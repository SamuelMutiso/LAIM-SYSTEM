from datetime import date

from flask import jsonify, request

from ..constants import HQ_BRANCH_ID
from ..extensions import db
from ..models import Branch, ChurchEvent
from ..schemas import EventIn
from ..security import ApiError, audit, login_required, require_write
from . import api
from .people import load


def _names():
    return {b.id: b.name for b in Branch.query.all()}


def _out(e, names):
    return {
        "id": e.id,
        "branch_id": e.branch_id,
        "branch": names.get(e.branch_id, ""),
        "all_branches": e.all_branches,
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
    q = ChurchEvent.query.filter(ChurchEvent.starts_on <= ends, ChurchEvent.ends_on >= starts)
    return q.filter(ChurchEvent.id != skip_id) if skip_id else q


def _check(user, data, skip_id=None):
    starts = data["starts_on"]
    ends = data["ends_on"] or starts
    if ends < starts:
        raise ApiError(422, "The last day can't be before the first day.", "ends_on")
    if (ends - starts).days > 30:
        raise ApiError(422, "An event can last at most 31 days.", "ends_on")
    if data["all_branches"] and user.branch_id != HQ_BRANCH_ID:
        raise ApiError(403, "Only the HQ secretary can set events for all branches.")
    names = _names()
    clash = _overlapping(starts, ends, skip_id)
    hq = clash.filter(ChurchEvent.all_branches.is_(True)).order_by(ChurchEvent.starts_on).first()
    if hq:
        raise ApiError(409, f"HQ has set {hq.title} for all branches on {_day(hq.starts_on)}" + (f" to {_day(hq.ends_on)}" if hq.ends_on != hq.starts_on else "") + ". Choose another date.", "starts_on")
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
        q = q.filter(db.or_(ChurchEvent.branch_id == branch, ChurchEvent.all_branches.is_(True)))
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
    audit(user, "Added event", f"{e.title} · {_day(starts)}" + (" · all branches" if e.all_branches else ""))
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
    audit(user, "Removed event", f"{e.title} · {_day(e.starts_on)}")
    db.session.delete(e)
    db.session.commit()
    return jsonify(ok=True)
