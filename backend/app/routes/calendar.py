from datetime import date
from decimal import Decimal

from flask import jsonify, request

from ..constants import HQ_BRANCH_ID
from ..extensions import db
from ..models import Branch, ChurchEvent, FundContribution, Member, Pledge
from ..schemas import EventIn, EventPledgeIn, FundGiftIn, money, payment_out, pledge_out
from ..security import ApiError, audit, claim_reference, login_required, release_reference, require_write
from . import api
from .people import OFFICE, load

KINDS = {"event": "event", "main": "main event", "crusade": "crusade"}


def _names():
    return {b.id: b.name for b in Branch.query.all()}


def _out(e, names):
    return {
        "id": e.id,
        "branch_id": e.branch_id,
        "branch": names.get(e.branch_id, ""),
        "all_branches": e.all_branches,
        "kind": e.kind,
        "date_tbc": e.date_tbc,
        "led_by": e.led_by,
        "speakers": e.speakers,
        "target": money(e.target) if e.target else None,
        "title": e.title,
        "starts_on": e.starts_on.isoformat(),
        "ends_on": e.ends_on.isoformat(),
        "time": e.time,
        "venue": e.venue,
        "details": e.details,
        "created_by": e.created_by_name,
    }


def _day(d):
    return f"{d:%a} {d.day} {d:%b %Y}"


def _date(raw):
    try:
        return date.fromisoformat(raw) if raw else None
    except ValueError:
        return None


def _overlapping(starts, ends, skip_id):
    q = ChurchEvent.query.filter(ChurchEvent.starts_on <= ends, ChurchEvent.ends_on >= starts, ChurchEvent.date_tbc.is_(False))
    return q.filter(ChurchEvent.id != skip_id) if skip_id else q


def _check(user, data, skip_id=None):
    if data["kind"] == "main":
        data["all_branches"] = True
    if data["all_branches"] and user.branch_id != HQ_BRANCH_ID:
        raise ApiError(403, "Only the HQ secretary can set main events or events for all branches.")
    if data["date_tbc"]:
        first = data["starts_on"].replace(day=1)
        return first, first
    starts = data["starts_on"]
    ends = data["ends_on"] or starts
    if ends < starts:
        raise ApiError(422, "The last day can't be before the first day.", "ends_on")
    if (ends - starts).days > 30:
        raise ApiError(422, "An event can last at most 31 days.", "ends_on")
    names = _names()
    clash = _overlapping(starts, ends, skip_id)
    hq = clash.filter(ChurchEvent.all_branches.is_(True)).order_by(ChurchEvent.starts_on).first()
    if hq:
        raise ApiError(409, f"HQ has set {hq.title} for all branches on {_day(hq.starts_on)}" + (f" to {_day(hq.ends_on)}" if hq.ends_on != hq.starts_on else "") + ". Choose another date.", "starts_on")
    if data["kind"] == "crusade":
        other = clash.filter(ChurchEvent.kind == "crusade").order_by(ChurchEvent.starts_on).first()
        if other:
            raise ApiError(409, f"{names.get(other.branch_id, 'Another branch')} has {other.title} on {_day(other.starts_on)}" + (f" to {_day(other.ends_on)}" if other.ends_on != other.starts_on else "") + ". All branches support one crusade at a time. Choose another date.", "starts_on")
    if not data["confirm"]:
        others = clash.filter(ChurchEvent.all_branches.is_(False))
        if not data["all_branches"]:
            others = others.filter(ChurchEvent.branch_id == user.branch_id)
        others = others.order_by(ChurchEvent.starts_on).all()
        if others:
            if data["all_branches"]:
                message = "Some churches already have events on these days. Pick a later date, or talk to them first."
            else:
                message = "Your branch already has an event on these days. Pick another date, or save it anyway."
            raise ApiError(409, message, extra={"clashes": [_out(e, names) for e in others]})
    return starts, ends


def _fill(e, data, starts, ends):
    e.title = data["title"].strip()
    e.starts_on, e.ends_on = starts, ends
    e.time, e.venue, e.details = data["time"].strip(), data["venue"].strip(), data["details"].strip()
    e.all_branches = data["all_branches"]
    e.kind = data["kind"]
    e.target = data["target"]
    e.date_tbc = data["date_tbc"]
    e.led_by, e.speakers = data["led_by"].strip(), data["speakers"].strip()


@api.get("/events")
@login_required()
def list_events(user):
    q = ChurchEvent.query
    starts, ends = _date(request.args.get("from")), _date(request.args.get("to"))
    if starts:
        q = q.filter(ChurchEvent.ends_on >= starts)
    if ends:
        q = q.filter(ChurchEvent.starts_on <= ends)
    branch = user.branch_id if user.role not in ("bishop", "admin") else request.args.get("branch_id", type=int)
    if branch:
        q = q.filter(db.or_(ChurchEvent.branch_id == branch, ChurchEvent.all_branches.is_(True), ChurchEvent.kind == "crusade"))
    names = _names()
    return jsonify([_out(e, names) for e in q.order_by(ChurchEvent.starts_on, ChurchEvent.all_branches.desc(), ChurchEvent.title).limit(500)])


@api.post("/events")
@login_required("secretary")
def create_event(user):
    require_write(user)
    data = load(EventIn)
    starts, ends = _check(user, data)
    e = ChurchEvent(branch_id=user.branch_id, created_by_id=user.id, created_by_name=user.name)
    _fill(e, data, starts, ends)
    db.session.add(e)
    audit(user, "Added " + KINDS[e.kind], f"{e.title} · " + (f"{starts:%B %Y}, dates to be confirmed" if e.date_tbc else _day(starts)) + (" · all branches" if e.all_branches else ""))
    db.session.commit()
    return jsonify(_out(e, _names())), 201


@api.put("/events/<int:eid>")
@login_required("secretary")
def update_event(user, eid):
    e = db.get_or_404(ChurchEvent, eid)
    require_write(user, e.branch_id)
    data = load(EventIn)
    starts, ends = _check(user, data, e.id)
    _fill(e, data, starts, ends)
    audit(user, "Edited event", f"{e.title} · {_day(starts)}")
    db.session.commit()
    return jsonify(_out(e, _names()))


@api.delete("/events/<int:eid>")
@login_required("secretary")
def delete_event(user, eid):
    e = db.get_or_404(ChurchEvent, eid)
    require_write(user, e.branch_id)
    if Pledge.query.filter_by(event_id=e.id).first() or FundContribution.query.filter_by(event_id=e.id).first():
        raise ApiError(409, "Money has been recorded for this event, so it can't be removed. Change its date instead.")
    audit(user, "Removed event", f"{e.title} · {_day(e.starts_on)}")
    db.session.delete(e)
    db.session.commit()
    return jsonify(ok=True)


def _visible(user, eid):
    e = db.get_or_404(ChurchEvent, eid)
    if user.role != "bishop" and not (e.branch_id == user.branch_id or e.all_branches or e.kind == "crusade"):
        raise ApiError(404, "Event not found.")
    return e


@api.get("/events/<int:eid>/giving")
@login_required(*OFFICE)
def event_giving(user, eid):
    e = _visible(user, eid)
    pledges = Pledge.query.filter_by(event_id=e.id).all()
    gifts = FundContribution.query.filter_by(event_id=e.id).order_by(FundContribution.date.desc()).all()
    zero = Decimal(0)
    cash = sum((g.amount for g in gifts), start=zero)
    pledged = sum((p.amount for p in pledges), start=zero)
    paid = sum((p.paid for p in pledges), start=zero)
    raised = cash + paid
    names = _names()
    by_branch = {}
    for g in gifts:
        by_branch.setdefault(g.branch_id, [zero, zero])[0] += g.amount
    for p in pledges:
        by_branch.setdefault(p.branch_id, [zero, zero])[0] += p.paid
        by_branch[p.branch_id][1] += p.amount
    mine = (lambda b: True) if user.role == "bishop" else (lambda b: b == user.branch_id)
    return jsonify(
        {
            "target": money(e.target) if e.target else None,
            "raised": money(raised),
            "gifts_total": money(cash),
            "pledged": money(pledged),
            "pledge_paid": money(paid),
            "owed": money(sum((p.balance for p in pledges), start=zero)),
            "remaining": money(max(e.target - raised, zero)) if e.target else None,
            "by_branch": [{"branch_id": b, "branch": names.get(b, ""), "raised": money(v[0]), "pledged": money(v[1])} for b, v in sorted(by_branch.items())],
            "pledges": sorted((pledge_out(p) for p in pledges if mine(p.branch_id)), key=lambda p: (-p["balance"], p["member_name"])),
            "gifts": [_gift_out(g) for g in gifts if mine(g.branch_id)],
            "can_record": user.role == "secretary",
        }
    )


@api.post("/events/<int:eid>/gifts")
@login_required("secretary")
def event_gift(user, eid):
    require_write(user)
    e = _visible(user, eid)
    data = load(FundGiftIn)
    m = db.session.get(Member, data["member_id"]) if data.get("member_id") else None
    if data.get("member_id") and (not m or m.branch_id != user.branch_id):
        raise ApiError(422, "Pick a member from your branch.", "member_id")
    contributor = m.full_name if m else (data.get("contributor") or "Cash").strip()
    claim_reference(data["method"], data["reference"], "event")
    g = FundContribution(project=e.title, event_id=e.id, date=data["date"], amount=data["amount"], method=data["method"], reference=data["reference"] if data["method"] != "cash" else "", member_id=m.id if m else None, contributor=contributor, branch_id=user.branch_id, recorded_by_id=user.id)
    db.session.add(g)
    audit(user, "Recorded event gift", f"{e.title} · {contributor} · KSh {data['amount']:,.0f}")
    db.session.commit()
    return jsonify(_gift_out(g)), 201


def _gift_out(g):
    return {**payment_out(g), "contributor": g.contributor, "member_id": g.member_id, "branch_id": g.branch_id}


@api.get("/funds")
@login_required(*OFFICE)
def list_funds(user):
    q = ChurchEvent.query.filter(db.or_(ChurchEvent.target.isnot(None), ChurchEvent.id.in_(db.session.query(FundContribution.event_id)), ChurchEvent.id.in_(db.session.query(Pledge.event_id))))
    if user.role != "bishop":
        q = q.filter(db.or_(ChurchEvent.branch_id == user.branch_id, ChurchEvent.all_branches.is_(True), ChurchEvent.kind == "crusade"))
    names = _names()
    return jsonify([_out(e, names) for e in q.order_by(ChurchEvent.starts_on)])


def _own_gift(user, eid, gid):
    g = FundContribution.query.filter_by(id=gid, event_id=eid).first_or_404()
    require_write(user, g.branch_id)
    return g


@api.put("/events/<int:eid>/gifts/<int:gid>")
@login_required("secretary")
def edit_event_gift(user, eid, gid):
    g = _own_gift(user, eid, gid)
    data = load(FundGiftIn)
    m = db.session.get(Member, data["member_id"]) if data.get("member_id") else None
    if data.get("member_id") and (not m or m.branch_id != user.branch_id):
        raise ApiError(422, "Pick a member from your branch.", "member_id")
    new_ref = data["reference"] if data["method"] != "cash" else ""
    if new_ref != (g.reference or ""):
        release_reference(g.reference)
        claim_reference(data["method"], new_ref, "event")
    before = g.amount
    g.date, g.amount, g.method, g.reference = data["date"], data["amount"], data["method"], new_ref
    g.member_id = m.id if m else None
    g.contributor = m.full_name if m else (data.get("contributor") or "Cash").strip()
    audit(user, "Edited event cash", f"{g.project} · KSh {before:,.0f} → KSh {g.amount:,.0f}")
    db.session.commit()
    return jsonify(_gift_out(g))


@api.delete("/events/<int:eid>/gifts/<int:gid>")
@login_required("secretary")
def delete_event_gift(user, eid, gid):
    g = _own_gift(user, eid, gid)
    release_reference(g.reference)
    audit(user, "Removed event cash", f"{g.project} · {g.contributor} · KSh {g.amount:,.0f}")
    db.session.delete(g)
    db.session.commit()
    return jsonify(ok=True)


@api.post("/events/<int:eid>/pledges")
@login_required("secretary")
def event_pledge(user, eid):
    require_write(user)
    e = _visible(user, eid)
    data = load(EventPledgeIn)
    m = db.session.get(Member, data["member_id"])
    if not m or m.branch_id != user.branch_id:
        raise ApiError(422, "Pick a member from your branch.", "member_id")
    p = Pledge(member_id=m.id, branch_id=m.branch_id, project=e.title, event_id=e.id, amount=data["amount"], pledged_on=date.today(), due_date=data["due_date"], notes=data["notes"])
    db.session.add(p)
    audit(user, "Recorded event pledge", f"{e.title} · {m.full_name} · KSh {data['amount']:,.0f}")
    db.session.commit()
    return jsonify(pledge_out(p)), 201
