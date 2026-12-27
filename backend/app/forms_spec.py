MEMBER = [("", "Choose…"), ("Not a member", "Not a member"), ("LAIM HQ", "Member at LAIM HQ"), ("Korrompoi", "Member at Korrompoi"), ("Milimani", "Member at Milimani"), ("Matuu", "Member at Matuu"), ("Noonkopir", "Member at Noonkopir")]
SEX = [("", "Choose…"), ("M", "Male"), ("F", "Female")]
CHILD_SEX = [("", "Choose…"), ("M", "Boy"), ("F", "Girl")]
YES_NO = ["", "Yes", "No"]


def f(key, label, kind="text", **extra):
    return {"key": key, "label": label, "type": kind, **extra}


def phone(key, label, **extra):
    return f(key, label, "phone", **extra)


def pick(key, label, options, **extra):
    return f(key, label, "select", options=[{"value": o[0], "label": o[1]} if isinstance(o, tuple) else {"value": o, "label": o or "Choose…"} for o in options], **extra)


def many(key, label, options, **extra):
    return f(key, label, "multi", options=[{"value": o, "label": o} for o in options], **extra)


def spouse(side, title):
    return {
        "title": title,
        "fields": [
            f(f"{side}_name", "Full name", required=True),
            f(f"{side}_birth_date", "Date of birth", "date", past=True),
            phone(f"{side}_phone", "Phone", required=True),
            f(f"{side}_residence", "Where you stay"),
            f(f"{side}_occupation", "Occupation"),
            f(f"{side}_church", "Branch / church"),
            many(f"{side}_status", "Status", ["Born again", "Water baptised", "Never married before", "Widowed", "Divorced"]),
            f(f"{side}_parent", "Parent / guardian’s name"),
            phone(f"{side}_parent_phone", "Their phone"),
        ],
    }


OFFICE_NOTES = f("notes", "Notes", "textarea")

FORMS = {
    "dedication": {
        "title": "Child dedication request",
        "short": "Child dedication",
        "plural": "Child dedications",
        "pdf": "child-dedication-request",
        "done": "Dedicated",
        "date_label": "Dedicated on",
        "summary": ["father_name", "mother_name", "guardian_name"],
        "groups": [
            {"title": "The child", "fields": [f("name", "Child’s full name", required=True), f("birth_date", "Date of birth", "date", past=True), pick("gender", "Gender", CHILD_SEX), f("place_of_birth", "Place of birth"), f("name_meaning", "Meaning of the name (optional)")]},
            {
                "title": "Parents or guardian",
                "fields": [
                    f("father_name", "Father’s full name"),
                    phone("father_phone", "Father’s phone"),
                    pick("father_member", "Is the father a member?", MEMBER),
                    f("mother_name", "Mother’s full name"),
                    phone("mother_phone", "Mother’s phone"),
                    pick("mother_member", "Is the mother a member?", MEMBER),
                    f("guardian_name", "Guardian (if not the parents)"),
                    f("guardian_relationship", "Relationship"),
                    phone("guardian_phone", "Guardian’s phone"),
                    f("residence", "Where the family stays"),
                    f("home_church", "Home church"),
                ],
            },
            {"title": "Dedication", "fields": [f("preferred_service", "Preferred Sunday service", placeholder="e.g. Sunday 10 January, main service")]},
        ],
        "office": [f("ceremony_date", "Dedicated on", "date"), f("place", "Place"), f("minister", "Officiating minister"), f("approved_by", "Approved by"), f("certificate_no", "Certificate no."), OFFICE_NOTES],
    },
    "baptism": {
        "title": "Water baptism application",
        "short": "Water baptism",
        "plural": "Water baptisms",
        "pdf": "water-baptism-application",
        "done": "Baptised",
        "summary": ["phone", "home_church"],
        "groups": [
            {"title": "Candidate", "fields": [f("name", "Full name", required=True), f("birth_date", "Date of birth", "date", past=True), phone("phone", "Phone", required=True), pick("gender", "Gender", SEX), f("home_church", "Home church"), f("home_church_leader", "Home church leader")]},
            {"title": "Testimony", "fields": [f("born_again_on", "When I got born again", placeholder="e.g. March 2023"), f("born_again_where", "Where"), f("testimony", "In a few words, how you came to Christ", "textarea"), pick("discipleship", "Discipleship class", ["", "Completed", "Attending", "Not yet"])]},
        ],
        "office": [f("ceremony_date", "Baptised on", "date"), f("place", "Place"), f("minister", "Officiating minister"), f("approved_by", "Approved by"), f("certificate_no", "Certificate no."), OFFICE_NOTES],
    },
    "marriage": {
        "title": "Marriage / wedding application",
        "short": "Marriage",
        "plural": "Marriages",
        "pdf": "marriage-application",
        "done": "Married",
        "summary": ["proposed_date", "groom_phone"],
        "note": "Please send this at least three months before the proposed wedding date.",
        "groups": [
            spouse("groom", "Groom"),
            spouse("bride", "Bride"),
            {"title": "The wedding", "fields": [f("proposed_date", "Proposed date", "date"), f("proposed_venue", "Proposed venue"), f("expected_guests", "Expected guests", "number")]},
        ],
        "office": [f("counselling", "Pre-marital counselling (date, counsellor)", "textarea"), f("ceremony_date", "Wedding date", "date"), f("place", "Place"), f("minister", "Officiating minister"), f("approved_by", "Pastor’s approval"), f("certificate_no", "Certificate no."), OFFICE_NOTES],
    },
    "new_member": {
        "title": "New member registration",
        "short": "New member",
        "plural": "New members",
        "pdf": "new-member-registration",
        "done": "Joined",
        "summary": ["phone", "residence"],
        "groups": [
            {
                "title": "Personal details",
                "fields": [
                    f("first_name", "First name", required=True),
                    f("other_names", "Other names"),
                    f("surname", "Surname", required=True),
                    pick("gender", "Gender", SEX, required=True),
                    f("birth_date", "Date of birth", "date", past=True),
                    f("occupation", "Occupation"),
                    pick("marital_status", "Marital status", ["", "Single", "Married", "Widowed", "Divorced", "Separated"]),
                    f("single_parent", "I am a single parent", "check"),
                ],
            },
            {"title": "Contact", "fields": [phone("phone", "Phone", required=True), phone("alt_phone", "Alternative phone"), f("email", "Email", "email"), f("residence", "Where you stay (estate / area)"), f("landmark", "Nearest landmark")]},
            {"title": "Family", "fields": [f("spouse_name", "Spouse’s name (if married)"), phone("spouse_phone", "Spouse’s phone"), f("children", "Children: name, date of birth, boy or girl, one per line", "textarea")]},
            {"title": "Church", "fields": [f("home_church", "Home church (Thursday cell)"), f("previous_church", "Previous church (if any)")]},
            {
                "title": "Spiritual life",
                "fields": [
                    pick("born_again", "Born again?", ["", "Yes", "No", "Would like to talk to a pastor"]),
                    f("born_again_date", "When", placeholder="e.g. 2019"),
                    pick("water_baptised", "Water baptised?", YES_NO),
                    f("water_baptism_date", "When", placeholder="e.g. 2020"),
                    pick("holy_spirit", "Holy Spirit baptism", ["", "Yes", "No", "Would like prayer"]),
                    many("serve_in", "I’d like to serve in", ["Worship", "Ushering", "Media", "Sunday School", "Intercession", "Youth", "Hospitality"]),
                    f("serve_other", "Other place to serve"),
                ],
            },
            {"title": "Your permission", "fields": [f("consent", "I agree that Lord’s Altar Ministries International may keep these details in its church records to contact me and care for me as a member. They will not be shared outside the church, and I can ask to see, correct or remove them at any time.", "check", required=True)]},
        ],
        "office": [f("ceremony_date", "Date joined", "date"), f("approved_by", "Received by"), OFFICE_NOTES],
    },
    "new_believer": {
        "title": "New believer — salvation decision",
        "short": "New believer",
        "plural": "New believers",
        "pdf": "new-believer-decision",
        "done": "Followed up",
        "summary": ["phone", "where"],
        "groups": [
            {"title": "About you", "fields": [f("name", "Full name", required=True), phone("phone", "Phone"), pick("gender", "Gender", SEX), pick("age_group", "Age group", ["", "Under 13", "13–19", "20–24", "25–35", "36+"]), f("residence", "Where you stay (estate / area)"), f("occupation", "Occupation / school")]},
            {
                "title": "Your decision",
                "fields": [
                    f("decision_date", "Date of decision", "date", past=True),
                    f("led_by", "Led to Christ by / counsellor"),
                    pick("where", "Where", ["", "Main Service", "Youth Service", "Home Church", "Kesha", "Crusade / outreach", "Other"]),
                    pick("first_time", "First time in church?", ["", "Yes", "No — I was a backslider returning", "No — from another church"]),
                    f("prayer_request", "Prayer request", "textarea"),
                ],
            },
        ],
        "office": [
            many("next_steps", "Next steps done", ["Bible given", "Assigned to home church", "Enrolled in discipleship class", "Booked for water baptism", "Visited at home"]),
            f("assigned_home_church", "Home church assigned"),
            f("follow_up_person", "Follow-up person"),
            phone("follow_up_phone", "Their phone"),
            f("ceremony_date", "Followed up on", "date"),
            f("approved_by", "Received by"),
            f("notes", "How the follow-up went", "textarea"),
        ],
    },
    "transfer": {
        "title": "Membership transfer",
        "short": "Membership transfer",
        "plural": "Membership transfers",
        "pdf": "membership-transfer-letter",
        "done": "Letter issued",
        "summary": ["from_church", "to_church"],
        "groups": [
            {"title": "Member", "fields": [f("name", "Full name", required=True), phone("phone", "Phone", required=True), f("member_since", "Member since", placeholder="e.g. 2015"), f("home_church", "Home church"), f("ministry_served", "Ministry / department served"), many("status", "Status", ["Born again", "Water baptised", "Holy Spirit baptised", "Married", "Single"])]},
            {"title": "Transfer", "fields": [f("from_church", "From (branch / church)", required=True), f("to_church", "To (branch / church)", required=True), f("reason", "Reason for the transfer", "textarea")]},
        ],
        "office": [f("certificate_no", "Ref. no."), f("ceremony_date", "Letter date", "date"), f("approved_by", "Pastor’s name"), f("notes", "Pastor’s remarks", "textarea")],
    },
    "visitor": {
        "title": "Visitor card",
        "short": "Visitor",
        "plural": "Visitors",
        "pdf": "visitor-card",
        "done": "Followed up",
        "summary": ["phone", "visit"],
        "groups": [
            {
                "title": "Welcome to Lord’s Altar",
                "fields": [
                    f("name", "Full name", required=True),
                    phone("phone", "Phone"),
                    f("residence", "Where you stay"),
                    pick("visit", "This is my", ["", "First visit", "Second visit", "I attend regularly"]),
                    pick("heard_from", "I heard about the church from", ["", "A friend / family", "Facebook", "YouTube", "Passing by", "Other"]),
                    many("would_like", "I would like", ["A pastor to call me", "To join a home church", "Prayer", "To know more about Jesus", "To become a member"]),
                    f("prayer_request", "Prayer request", "textarea"),
                ],
            }
        ],
        "office": [f("ceremony_date", "Followed up on", "date"), f("approved_by", "Followed up by"), f("notes", "Notes", "textarea")],
    },
}

DONE = {
    "dedication": {"record": "Child dedication record", "title": "The dedication", "drop": ["Dedication"], "fields": [f("done_date", "Date the child was dedicated", "date", past=True, required=True), f("done_place", "Where (church / branch)"), f("done_minister", "Dedicated by (minister)")]},
    "baptism": {"record": "Water baptism record", "title": "The baptism", "drop": [], "fields": [f("done_date", "Date you were baptised", "date", past=True, required=True), f("done_place", "Where (church / branch)"), f("done_minister", "Baptised by (minister)")]},
    "marriage": {"record": "Marriage record", "title": "The wedding", "drop": ["The wedding"], "fields": [f("done_date", "Wedding date", "date", past=True, required=True), f("done_place", "Where (church / venue)"), f("done_minister", "Officiating minister")]},
}
DONE_TO_OFFICE = {"done_date": "ceremony_date", "done_place": "place", "done_minister": "minister"}
NO_BISHOP = {"new_believer", "visitor"}

COLUMNS = ("name", "birth_date", "gender", "phone", "home_church")
OFFICE_COLUMNS = ("ceremony_date", "place", "minister", "approved_by", "certificate_no", "notes")


def groups_of(kind, done=False, office=False):
    spec = FORMS[kind]
    if not (done and kind in DONE):
        return spec["groups"]
    extra = DONE[kind]
    kept = [g for g in spec["groups"] if g["title"] not in extra["drop"]]
    return kept if office else kept + [{"title": extra["title"], "fields": extra["fields"]}]


def fields_of(kind, office=False, done=False):
    out = [x for g in groups_of(kind, done, office) for x in g["fields"]]
    return out + (FORMS[kind]["office"] if office else [])


def title_of(kind, a):
    if kind == "marriage":
        return " & ".join(x for x in (a.get("groom_name"), a.get("bride_name")) if x)
    if kind == "new_member":
        return " ".join(x for x in (a.get("first_name"), a.get("other_names"), a.get("surname")) if x)
    return a.get("name", "")


def contact_of(kind, a):
    return a.get("phone") or a.get("groom_phone") or a.get("father_phone") or a.get("mother_phone") or a.get("guardian_phone") or ""


def public_spec(kind, office=False, done=False):
    spec = FORMS[kind]
    out = {k: spec[k] for k in ("title", "short", "plural", "pdf", "done", "summary")}
    if done and kind in DONE:
        out["title"] = DONE[kind]["record"]
    out |= {"groups": groups_of(kind, done), "note": "" if done else spec.get("note", ""), "kind": kind, "can_be_done": kind in DONE, "needs_bishop": kind not in NO_BISHOP, "already_done": done}
    if office and kind in DONE:
        out |= {"done_title": DONE[kind]["record"], "done_groups": groups_of(kind, True, True)}
    return out | ({"office": spec["office"]} if office else {})
