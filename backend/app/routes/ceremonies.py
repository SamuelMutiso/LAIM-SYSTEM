import secrets
from datetime import timedelta

from flask import jsonify, request

from ..extensions import db, limiter
from ..models import AuditLog, Branch, Ceremony, FormLink, utcnow
from ..schemas import CeremonyIn
from ..security import ApiError, apply_scope, audit, login_required, require_write
from . import api
from .auth import _aware
from .people import OFFICE, load

DETAILS = {
    "dedication": ["place_of_birth", "name_meaning", "father_name", "father_phone", "father_member", "mother_name", "mother_phone", "mother_member", "guardian_name", "guardian_relationship", "guardian_phone", "residence", "preferred_service"],
    "baptism": ["born_again_on", "born_again_where", "testimony", "discipleship", "home_church_leader"],
}
LABEL = {"dedication": "child dedication", "baptism": "water baptism"}
OFFICE_FIELDS = ["ceremony_date", "place", "minister", "approved_by", "certificate_no", "notes"]


def _out(c, names):
    return {
        "id": c.id,
        "branch_id": c.branch_id,
        "branch": names.get(c.branch_id, ""),
        "kind": c.kind,
        "source": c.source,
        "status": "done" if c.ceremony_date else ("approved" if c.reviewed else "new"),
        "name": c.name,
        "birth_date": c.birth_date.isoformat() if c.birth_date else None,
        "gender": c.gender,
        "phone": c.phone,
        "home_church": c.home_church,
        **{k: (c.details or {}).get(k, "") for k in DETAILS[c.kind]},
        "ceremony_date": c.ceremony_date.isoformat() if c.ceremony_date else None,
        "place": c.place,
        "minister": c.minister,
        "approved_by": c.approved_by,
        "certificate_no": c.certificate_no,
        "notes": c.notes,
        "created_by": c.created_by_name,
        "created_at": _aware(c.created_at).isoformat(),
    }


def _names():
    return {b.id: b.name for b in Branch.query.all()}


def _fill(c, data, office):
    c.name, c.birth_date, c.gender, c.phone, c.home_church = data["name"], data["birth_date"], data["gender"], data["phone"], data["home_church"]
    c.details = {k: data.get(k, "") for k in DETAILS[c.kind]}
    if office:
        for k in OFFICE_FIELDS:
            setattr(c, k, data[k])


def _link_out(link):
    return {
        "id": link.id,
        "token": link.token,
        "kind": link.kind,
        "expires_at": _aware(link.expires_at).isoformat(),
        "live": link.active and _aware(link.expires_at) > utcnow(),
        "submissions": link.submissions,
        "created_by": link.created_by_name,
    }


@api.get("/ceremonies")
@login_required(*OFFICE)
def list_ceremonies(user):
    q = apply_scope(Ceremony.query, Ceremony, user)
    if request.args.get("kind") in DETAILS:
        q = q.filter(Ceremony.kind == request.args["kind"])
    names = _names()
    rows = q.order_by(Ceremony.ceremony_date.is_(None).desc(), Ceremony.ceremony_date.desc(), Ceremony.created_at.desc()).limit(2000)
    return jsonify([_out(c, names) for c in rows])


@api.post("/ceremonies")
@login_required("secretary")
def create_ceremony(user):
    require_write(user)
    data = load(CeremonyIn)
    c = Ceremony(branch_id=user.branch_id, kind=data["kind"], source="office", reviewed=True, created_by_name=user.name)
    _fill(c, data, True)
    db.session.add(c)
    audit(user, f"Recorded {LABEL[c.kind]}", c.name)
    db.session.commit()
    return jsonify(_out(c, _names())), 201


@api.put("/ceremonies/<int:cid>")
@login_required("secretary")
def update_ceremony(user, cid):
    c = db.get_or_404(Ceremony, cid)
    require_write(user, c.branch_id)
    data = load(CeremonyIn)
    if data["kind"] != c.kind:
        raise ApiError(422, "The type of record can't be changed.", "kind")
    _fill(c, data, True)
    c.reviewed = True
    audit(user, f"Updated {LABEL[c.kind]}", c.name)
    db.session.commit()
    return jsonify(_out(c, _names()))


@api.delete("/ceremonies/<int:cid>")
@login_required("secretary")
def delete_ceremony(user, cid):
    c = db.get_or_404(Ceremony, cid)
    require_write(user, c.branch_id)
    audit(user, f"Removed {LABEL[c.kind]}", c.name)
    db.session.delete(c)
    db.session.commit()
    return jsonify(ok=True)


@api.get("/form-links")
@login_required("secretary")
def list_links(user):
    rows = FormLink.query.filter_by(branch_id=user.branch_id).order_by(FormLink.created_at.desc()).limit(50)
    return jsonify([_link_out(x) for x in rows])


@api.post("/form-links")
@login_required("secretary")
def create_link(user):
    require_write(user)
    body = request.get_json(silent=True) or {}
    kind = body.get("kind")
    if kind not in DETAILS:
        raise ApiError(422, "Choose dedication or baptism.", "kind")
    days = body.get("days", 14)
    if days not in (3, 7, 14, 30):
        raise ApiError(422, "Choose how long the link works.", "days")
    link = FormLink(token=secrets.token_urlsafe(16), branch_id=user.branch_id, kind=kind, expires_at=utcnow() + timedelta(days=days), created_by_name=user.name)
    db.session.add(link)
    audit(user, f"Made a {LABEL[kind]} form link", f"works for {days} days")
    db.session.commit()
    return jsonify(_link_out(link)), 201


@api.post("/form-links/<int:lid>/stop")
@login_required("secretary")
def stop_link(user, lid):
    link = db.get_or_404(FormLink, lid)
    require_write(user, link.branch_id)
    link.active = False
    audit(user, f"Stopped a {LABEL[link.kind]} form link", "")
    db.session.commit()
    return jsonify(_link_out(link))


def _open_link(token):
    link = FormLink.query.filter_by(token=str(token)[:40]).first()
    if not link or not link.active or _aware(link.expires_at) <= utcnow():
        raise ApiError(404, "This form link has expired or was stopped. Ask the church office for a new one.")
    return link


@api.get("/public/forms/<token>")
@limiter.limit("60 per minute")
def public_form(token):
    link = _open_link(token)
    return jsonify(kind=link.kind, branch=_names().get(link.branch_id, ""), expires_at=_aware(link.expires_at).isoformat())


@api.post("/public/forms/<token>")
@limiter.limit("10 per hour")
def public_submit(token):
    link = _open_link(token)
    data = load(CeremonyIn)
    if data["kind"] != link.kind:
        raise ApiError(422, "This link is for a different form.")
    if link.submissions >= 300:
        raise ApiError(429, "This link has received too many forms. Ask the church office for a new one.")
    if data.get("website"):
        return jsonify(ok=True), 201
    c = Ceremony(branch_id=link.branch_id, kind=link.kind, source="online", reviewed=False, link_id=link.id, created_by_name="Filled online")
    _fill(c, data, False)
    link.submissions += 1
    db.session.add(c)
    db.session.add(AuditLog(user_name="Online form", branch_id=link.branch_id, action=f"Received {LABEL[c.kind]} form", target=c.name[:300]))
    db.session.commit()
    return jsonify(ok=True), 201
