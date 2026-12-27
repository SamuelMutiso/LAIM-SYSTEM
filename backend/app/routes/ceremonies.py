import re
import secrets
from datetime import date, timedelta

from flask import jsonify, request

from ..extensions import db, limiter
from ..forms_spec import COLUMNS, DONE, DONE_TO_OFFICE, FORMS, NO_BISHOP, OFFICE_COLUMNS, contact_of, fields_of, public_spec, title_of
from ..models import AuditLog, Branch, Ceremony, FormLink, User, utcnow
from ..security import ApiError, apply_scope, audit, login_required, require_write
from . import api
from .auth import _aware
from .people import OFFICE

PHONE = re.compile(r"^\+?[0-9 ]{7,16}$")
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
NEEDS_PARENT = ("father_name", "mother_name", "guardian_name")
PARENT_PHONES = ("father_phone", "mother_phone", "guardian_phone")


def _clean(kind, body, office, done=False):
    out = {}
    for fd in fields_of(kind, office, done):
        key, t, raw = fd["key"], fd["type"], body.get(fd["key"])
        if t == "check":
            value = raw is True or raw in ("true", "on", "1")
            if fd.get("required") and not value:
                raise ApiError(422, "Please tick this box to continue.", key)
            out[key] = value
            continue
        if t == "multi":
            allowed = {o["value"] for o in fd["options"]}
            items = raw if isinstance(raw, list) else ([raw] if raw else [])
            out[key] = [x for x in items if x in allowed]
            continue
        value = str(raw).strip() if raw is not None else ""
        if not value:
            if fd.get("required"):
                raise ApiError(422, f"Please fill in: {fd['label']}.", key)
            out[key] = ""
            continue
        if t == "date":
            try:
                d = date.fromisoformat(value)
            except ValueError:
                raise ApiError(422, "Choose a valid date.", key)
            if fd.get("past") and d > date.today():
                raise ApiError(422, "This date can't be in the future.", key)
        elif t == "phone" and not PHONE.match(value):
            raise ApiError(422, "Enter a phone number like 0712 345678.", key)
        elif t == "email" and not EMAIL.match(value):
            raise ApiError(422, "Enter a valid email address.", key)
        elif t == "number" and (not value.isdigit() or int(value) > 100000):
            raise ApiError(422, "Enter a number.", key)
        elif t == "select" and value not in {o["value"] for o in fd["options"]}:
            raise ApiError(422, "Choose one of the options.", key)
        limit = 2000 if t == "textarea" else 160
        if len(value) > limit:
            raise ApiError(422, f"Keep it under {limit} characters.", key)
        out[key] = value
    if kind == "dedication":
        if not any(out.get(k) for k in NEEDS_PARENT):
            raise ApiError(422, "Enter at least one parent or guardian.", "father_name")
        if not any(out.get(k) for k in PARENT_PHONES):
            raise ApiError(422, "Enter at least one phone number for a parent or guardian.", "father_phone")
    return out


def _answers(c):
    base = {k: getattr(c, k) for k in COLUMNS}
    base["birth_date"] = c.birth_date.isoformat() if c.birth_date else ""
    return {**{k: v or "" for k, v in base.items()}, **(c.details or {})}


def _status(c):
    if not c.reviewed:
        return "new"
    if c.signed_at or c.kind in NO_BISHOP:
        return "official"
    return "waiting"


def _out(c, names):
    office = {k: getattr(c, k) or "" for k in OFFICE_COLUMNS}
    office["ceremony_date"] = c.ceremony_date.isoformat() if c.ceremony_date else ""
    return {
        "id": c.id,
        "branch_id": c.branch_id,
        "branch": names.get(c.branch_id, ""),
        "kind": c.kind,
        "source": c.source,
        "status": _status(c),
        "already_done": bool(c.already_done),
        "name": c.name,
        "phone": c.phone,
        "answers": {**_answers(c), **office},
        "created_by": c.created_by_name,
        "created_at": _aware(c.created_at).isoformat(),
        "signed_by": c.signed_by_name,
        "signed_at": _aware(c.signed_at).isoformat() if c.signed_at else None,
        "sign_code": c.sign_code or "",
    }


def _names():
    return {b.id: b.name for b in Branch.query.all()}


def _store(c, data, office):
    details = {k: v for k, v in data.items() if k not in OFFICE_COLUMNS}
    c.name = title_of(c.kind, data)[:160] or "No name"
    c.phone = contact_of(c.kind, data)[:20]
    c.birth_date = date.fromisoformat(data["birth_date"]) if data.get("birth_date") else None
    c.gender = data.get("gender", "")[:1]
    c.home_church = data.get("home_church", "")[:120]
    if office:
        c.details = details
        for k in OFFICE_COLUMNS:
            v = data.get(k, "")
            setattr(c, k, date.fromisoformat(v) if (k == "ceremony_date" and v) else (None if k == "ceremony_date" else v))
    else:
        c.details = {k: v for k, v in details.items() if k not in {x["key"] for x in FORMS[c.kind]["office"]}}


def _unsign(c):
    c.signed_by_id, c.signed_by_name, c.signed_at, c.sign_code = None, "", None, None


def _kind(raw):
    if raw not in FORMS:
        raise ApiError(422, "Choose the form.", "kind")
    return raw


def _link_out(link):
    expired = _aware(link.expires_at) <= utcnow()
    return {
        "id": link.id,
        "token": link.token,
        "kind": link.kind,
        "label": link.label,
        "single_use": link.single_use,
        "already_done": link.already_done,
        "expires_at": _aware(link.expires_at).isoformat(),
        "used_at": _aware(link.used_at).isoformat() if link.used_at else None,
        "live": link.active and not expired,
        "state": "used" if link.used_at and link.single_use else ("stopped" if not link.active else ("expired" if expired else "live")),
        "submissions": link.submissions,
        "created_by": link.created_by_name,
    }


@api.get("/forms/specs")
@login_required(*OFFICE)
def form_specs(user):
    return jsonify({k: public_spec(k, office=True) for k in FORMS})


@api.get("/ceremonies")
@login_required(*OFFICE)
def list_ceremonies(user):
    q = apply_scope(Ceremony.query, Ceremony, user)
    if request.args.get("kind") in FORMS:
        q = q.filter(Ceremony.kind == request.args["kind"])
    names = _names()
    rows = q.order_by(Ceremony.ceremony_date.is_(None).desc(), Ceremony.ceremony_date.desc(), Ceremony.created_at.desc()).limit(2000)
    return jsonify([_out(c, names) for c in rows])


@api.get("/ceremonies/counts")
@login_required(*OFFICE)
def ceremony_counts(user):
    q = apply_scope(Ceremony.query, Ceremony, user)
    rows = q.with_entities(Ceremony.kind, Ceremony.reviewed, Ceremony.signed_at.is_(None), db.func.count()).group_by(Ceremony.kind, Ceremony.reviewed, Ceremony.signed_at.is_(None)).all()
    out = {k: {"new": 0, "waiting": 0, "total": 0} for k in FORMS}
    for kind, reviewed, unsigned, n in rows:
        if kind in out:
            out[kind]["total"] += n
            if not reviewed:
                out[kind]["new"] += n
            elif unsigned and kind not in NO_BISHOP:
                out[kind]["waiting"] += n
    return jsonify(out)


def _visible(user, cid):
    c = db.get_or_404(Ceremony, cid)
    if user.role != "bishop" and c.branch_id != user.branch_id:
        raise ApiError(404, "Not found")
    return c


@api.get("/ceremonies/<int:cid>")
@login_required(*OFFICE)
def get_ceremony(user, cid):
    c = _visible(user, cid)
    signer = db.session.get(User, c.signed_by_id) if c.signed_by_id else None
    return jsonify({**_out(c, _names()), "signature": signer.signature if signer and c.signed_at else None})


@api.post("/ceremonies/<int:cid>/sign")
@login_required("bishop")
def sign_ceremony(user, cid):
    c = db.get_or_404(Ceremony, cid)
    if c.kind in NO_BISHOP:
        raise ApiError(422, "This kind of form does not need the Bishop's approval.")
    if not c.reviewed:
        raise ApiError(422, "The branch secretary has to check this form first.")
    if c.signed_at:
        raise ApiError(409, "You have already approved this record.")
    if not user.signature:
        raise ApiError(422, "Save your signature first, then approve.")
    c.signed_by_id, c.signed_by_name, c.signed_at = user.id, user.name, utcnow()
    while True:
        code = secrets.token_hex(4).upper()
        code = f"{code[:4]}-{code[4:]}"
        if not Ceremony.query.filter_by(sign_code=code).first():
            break
    c.sign_code = code
    audit(user, f"Approved and signed {FORMS[c.kind]['short'].lower()}", c.name)
    db.session.commit()
    return jsonify(_out(c, _names()))


@api.get("/me/signature")
@login_required("bishop")
def my_signature(user):
    return jsonify(signature=user.signature)


@api.put("/me/signature")
@login_required("bishop")
def save_signature(user):
    image = (request.get_json(silent=True) or {}).get("signature") or ""
    if not image.startswith("data:image/png;base64,") or not 200 < len(image) < 400_000:
        raise ApiError(422, "Draw your signature, then save.")
    user.signature = image
    audit(user, "Saved signature", "")
    db.session.commit()
    return jsonify(signature=user.signature)


@api.get("/public/verify/<code>")
@limiter.limit("30 per minute")
def verify_record(code):
    c = Ceremony.query.filter_by(sign_code=str(code).strip().upper()[:20]).first()
    if not c or not c.signed_at:
        raise ApiError(404, "No signed record has this code. Check the code and try again.")
    return jsonify(
        title=FORMS[c.kind]["title"],
        name=c.name,
        branch=_names().get(c.branch_id, ""),
        signed_by=c.signed_by_name,
        signed_on=_aware(c.signed_at).date().isoformat(),
        ceremony_date=c.ceremony_date.isoformat() if c.ceremony_date else None,
        code=c.sign_code,
    )


@api.post("/ceremonies")
@login_required("secretary")
def create_ceremony(user):
    require_write(user)
    body = request.get_json(silent=True) or {}
    kind = _kind(body.get("kind"))
    done = bool(body.get("already_done")) and kind in DONE
    data = _clean(kind, body, True, done)
    if done and not data.get("ceremony_date"):
        raise ApiError(422, "Enter the date it was done.", "ceremony_date")
    c = Ceremony(branch_id=user.branch_id, kind=kind, source="office", reviewed=True, already_done=done, created_by_name=user.name)
    _store(c, data, True)
    db.session.add(c)
    audit(user, f"Recorded {FORMS[kind]['short'].lower()}", c.name)
    db.session.commit()
    return jsonify(_out(c, _names())), 201


@api.put("/ceremonies/<int:cid>")
@login_required("secretary")
def update_ceremony(user, cid):
    c = db.get_or_404(Ceremony, cid)
    require_write(user, c.branch_id)
    body = request.get_json(silent=True) or {}
    data = _clean(c.kind, body, True, c.already_done)
    if c.already_done and not data.get("ceremony_date"):
        raise ApiError(422, "Enter the date it was done.", "ceremony_date")
    _store(c, data, True)
    was_signed = bool(c.signed_at)
    c.reviewed = True
    _unsign(c)
    audit(user, f"Updated {FORMS[c.kind]['short'].lower()}", c.name + (" · needs the Bishop's approval again" if was_signed else ""))
    db.session.commit()
    return jsonify(_out(c, _names()))


@api.delete("/ceremonies/<int:cid>")
@login_required("secretary")
def delete_ceremony(user, cid):
    c = db.get_or_404(Ceremony, cid)
    require_write(user, c.branch_id)
    audit(user, f"Removed {FORMS[c.kind]['short'].lower()}", c.name)
    db.session.delete(c)
    db.session.commit()
    return jsonify(ok=True)


@api.get("/form-links")
@login_required("secretary")
def list_links(user):
    rows = FormLink.query.filter_by(branch_id=user.branch_id).order_by(FormLink.created_at.desc()).limit(100)
    return jsonify([_link_out(x) for x in rows])


@api.post("/form-links")
@login_required("secretary")
def create_link(user):
    require_write(user)
    body = request.get_json(silent=True) or {}
    kind = _kind(body.get("kind"))
    days = body.get("days", 7)
    if days not in (1, 3, 7, 14, 30):
        raise ApiError(422, "Choose how long the link works.", "days")
    single = body.get("single_use", True) is not False
    done = body.get("already_done") is True and kind in DONE
    label = str(body.get("label") or "").strip()[:120]
    link = FormLink(token=secrets.token_urlsafe(16), branch_id=user.branch_id, kind=kind, expires_at=utcnow() + timedelta(days=days), single_use=single, already_done=done, label=label, created_by_name=user.name)
    db.session.add(link)
    audit(user, f"Made a {FORMS[kind]['short'].lower()} form link", (f"for {label} · " if label else "") + ("already done · " if done else "") + ("one-time" if single else "open") + f" · {days} days")
    db.session.commit()
    return jsonify(_link_out(link)), 201


@api.post("/form-links/<int:lid>/stop")
@login_required("secretary")
def stop_link(user, lid):
    link = db.get_or_404(FormLink, lid)
    require_write(user, link.branch_id)
    link.active = False
    audit(user, f"Stopped a {FORMS[link.kind]['short'].lower()} form link", link.label)
    db.session.commit()
    return jsonify(_link_out(link))


def _open_link(token):
    link = FormLink.query.filter_by(token=str(token)[:40]).first()
    if link and link.single_use and link.used_at:
        raise ApiError(410, "This form has already been sent. Thank you. If something needs changing, contact the church office.")
    if not link or not link.active or _aware(link.expires_at) <= utcnow():
        raise ApiError(404, "This form link has expired or was stopped. Ask the church office for a new one.")
    return link


@api.get("/public/forms/<token>")
@limiter.limit("60 per minute")
def public_form(token):
    link = _open_link(token)
    return jsonify(spec=public_spec(link.kind, done=link.already_done), branch=_names().get(link.branch_id, ""), expires_at=_aware(link.expires_at).isoformat(), single_use=link.single_use)


@api.post("/public/forms/<token>")
@limiter.limit("10 per hour")
def public_submit(token):
    link = _open_link(token)
    body = request.get_json(silent=True) or {}
    if link.submissions >= 300:
        raise ApiError(429, "This link has received too many forms. Ask the church office for a new one.")
    if body.get("website"):
        return jsonify(ok=True), 201
    data = _clean(link.kind, body, False, link.already_done)
    c = Ceremony(branch_id=link.branch_id, kind=link.kind, source="online", reviewed=False, already_done=link.already_done, link_id=link.id, created_by_name="Filled online")
    _store(c, {k: v for k, v in data.items() if k not in DONE_TO_OFFICE}, False)
    if link.already_done:
        c.ceremony_date = date.fromisoformat(data["done_date"])
        c.place, c.minister = data.get("done_place", ""), data.get("done_minister", "")
    link.submissions += 1
    if link.single_use:
        link.used_at = utcnow()
    db.session.add(c)
    db.session.add(AuditLog(user_name="Online form", branch_id=link.branch_id, action=f"Received {FORMS[link.kind]['short'].lower()} form", target=c.name[:300]))
    db.session.commit()
    return jsonify(ok=True), 201
