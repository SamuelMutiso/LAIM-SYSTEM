import secrets

from flask import jsonify, request

from ..constants import HQ_BRANCH_ID
from ..extensions import db
from ..models import Branch, Department, HomeChurch, User, utcnow
from ..schemas import AccountIn
from ..security import ApiError, audit, login_required
from . import api
from .auth import _aware
from .people import load

PASSWORD_LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _out(u, cells, departments):
    locked = _aware(u.locked_until)
    return {
        **u.to_dict(),
        "active": u.active,
        "locked": bool(locked and locked > utcnow()),
        "last_login_at": _aware(u.last_login_at).isoformat() if u.last_login_at else None,
        "works_in": cells.get(u.cell_id) or departments.get(u.department_id),
    }


def _names(model):
    return {x.id: x.name for x in model.query.all()}


def _one(u):
    return _out(u, _names(HomeChurch), _names(Department))


def _target(uid):
    u = db.get_or_404(User, uid)
    if u.role == "admin":
        raise ApiError(403, "System admin accounts can't be changed here.")
    return u


def _free_email(raw, keep_id=None):
    email = raw.strip().lower()
    other = User.query.filter(db.func.lower(User.email) == email).first()
    if other and other.id != keep_id:
        raise ApiError(409, "Another account already uses that email.", "email")
    return email


def _new_password(u, chosen=""):
    password = chosen or "".join(secrets.choice(PASSWORD_LETTERS) for _ in range(12))
    u.set_password(password)
    u.failed_logins = 0
    u.locked_until = None
    u.sign_out_everywhere()
    return password


@api.get("/accounts")
@login_required("admin")
def list_accounts(user):
    cells, departments = _names(HomeChurch), _names(Department)
    return jsonify(
        accounts=[_out(u, cells, departments) for u in User.query.order_by(User.active.desc(), User.branch_id, User.role, User.name)],
        cells=[{"id": c.id, "name": c.name, "branch_id": c.branch_id} for c in HomeChurch.query.filter_by(active=True).order_by(HomeChurch.name)],
        departments=[{"id": x.id, "name": x.name, "branch_id": x.branch_id} for x in Department.query.filter_by(active=True).order_by(Department.name)],
    )


def _chosen_password(data):
    chosen = data.get("password", "")
    if chosen and len(chosen) < 10:
        raise ApiError(422, "Use at least 10 characters, or leave it empty.", "password")
    return chosen


def _place(u, data):
    role = data["role"]
    branch_id = HQ_BRANCH_ID if role == "bishop" else data["branch_id"]
    if not branch_id or not db.session.get(Branch, branch_id):
        raise ApiError(422, "Choose the branch.", "branch_id")
    u.role, u.branch_id, u.cell_id, u.department_id = role, branch_id, None, None
    if role == "cell_leader":
        cell = db.session.get(HomeChurch, data["cell_id"] or 0)
        if not cell or cell.branch_id != branch_id:
            raise ApiError(422, "Choose the home church.", "cell_id")
        u.cell_id = cell.id
    if role == "dept_leader":
        dep = db.session.get(Department, data["department_id"] or 0)
        if not dep or dep.branch_id != branch_id:
            raise ApiError(422, "Choose the department.", "department_id")
        u.department_id = dep.id


@api.post("/accounts")
@login_required("admin")
def create_account(user):
    data = load(AccountIn)
    u = User(email=_free_email(data["email"]), name=data["name"].strip())
    _place(u, data)
    password = _new_password(u, _chosen_password(data))
    db.session.add(u)
    audit(user, "Created account", f"{u.name} · {u.email}")
    db.session.commit()
    return jsonify(account=_one(u), password=password), 201


@api.put("/accounts/<int:uid>")
@login_required("admin")
def edit_account(user, uid):
    u = _target(uid)
    data = load(AccountIn)
    before = (u.email, u.role, u.branch_id, u.cell_id, u.department_id)
    u.email = _free_email(data["email"], u.id)
    u.name = data["name"].strip()
    _place(u, data)
    if (u.role, u.branch_id, u.cell_id, u.department_id) != before[1:]:
        u.sign_out_everywhere()
    audit(user, "Edited account", f"{u.name} · {before[0]}" + (f" → {u.email}" if u.email != before[0] else ""))
    db.session.commit()
    return jsonify(account=_one(u))


@api.post("/accounts/<int:uid>/password")
@login_required("admin")
def reset_account_password(user, uid):
    u = _target(uid)
    if not u.active:
        raise ApiError(422, "This account is closed. Reopen it first.")
    password = _new_password(u, _chosen_password(request.get_json(silent=True) or {}))
    audit(user, "Reset password", f"{u.name} · {u.email}")
    db.session.commit()
    return jsonify(account=_one(u), password=password)


@api.post("/accounts/<int:uid>/active")
@login_required("admin")
def open_or_close_account(user, uid):
    u = _target(uid)
    active = (request.get_json(silent=True) or {}).get("active")
    if not isinstance(active, bool):
        raise ApiError(422, "Say whether to open or close the account.")
    u.active = active
    password = None
    if active:
        password = _new_password(u)
    else:
        u.sign_out_everywhere()
    audit(user, "Reopened account" if active else "Closed account", f"{u.name} · {u.email}")
    db.session.commit()
    return jsonify(account=_one(u), password=password)


@api.post("/accounts/<int:uid>/sign-out")
@login_required("admin")
def sign_out_account(user, uid):
    u = _target(uid)
    u.sign_out_everywhere()
    audit(user, "Signed out everywhere", f"{u.name} · {u.email}")
    db.session.commit()
    return jsonify(account=_one(u))
