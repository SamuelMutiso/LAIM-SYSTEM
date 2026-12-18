from datetime import timedelta

BRANCHES = [
    (1, "LAIM", "LAIM Headquarters"),
    (2, "KOR", "Lord's Altar Korrompoi"),
    (3, "MIL", "Lord's Altar Milimani"),
    (4, "MAT", "Lord's Altar Matuu"),
    (5, "NKP", "Lord's Altar Noonkopir"),
]
HQ_BRANCH_ID = 1

ROLES = ("bishop", "pastor", "secretary", "cell_leader", "dept_leader", "admin", "instruments")
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
SERVICE_DAYS = {
    "Main Service": (6,),
    "Morning Glory": (0, 1, 2, 3, 4),
    "Evening Prayer Service": (1,),
    "Bible Study": (2,),
    "Overnight Kesha": (4,),
}
MONTHLY_SERVICES = {
    "Youth Kesha": ("the last Monday of the month", lambda day: day.weekday() == 0 and (day + timedelta(days=7)).month != day.month),
    "Leaders' Kesha": ("the first Friday of the month", lambda day: day.weekday() == 4 and day.day <= 7),
}
SERVICES = (*SERVICE_DAYS, *MONTHLY_SERVICES, "Other")
GENDERS = ("M", "F")
MARITAL = ("Single", "Married", "Widowed", "Divorced", "Separated")
MEMBER_STATUS = ("Active", "Inactive", "Transferred", "Deceased")
PAYMENT_METHODS = ("mpesa", "bank", "cash")
DENOMINATIONS = (1000, 500, 200, 100, 50, 20, 10, 5, 1)
CONDITIONS = ("Excellent", "Good", "Fair", "Needs repair", "Missing")
INVENTORY_CATEGORIES = (
    "Keyboards & Pianos",
    "Guitars",
    "Drums & Percussion",
    "Microphones",
    "Speakers",
    "Mixers",
    "Amplifiers & Combos",
    "Stands",
    "Cables & Accessories",
    "Media & Projection",
    "Lighting",
    "Generators & Power",
    "Tents & Outdoor",
    "Furniture",
)
INVENTORY_USES = ("Church", "Crusade")


def group_for(age, gender, marital_status, single_parent):
    if age is None:
        return None
    if age <= 12:
        return "sunday_school"
    if age <= 19:
        return "teens"
    if marital_status in ("Married", "Widowed") or single_parent:
        return "mothers" if gender == "F" else "fathers"
    if age <= 24:
        return "junior_youth"
    return "senior_youth"
