"""Create fictional demo data once, in one transaction."""

from datetime import timedelta

from app.db.session import SessionLocal, initialize, write
from app.models import Contact, Conversation, GroupDetail, Participant, User
from app.repositories import message_repository as messages
from app.repositories import user_repository as users
from app.utils.ids import new_id
from app.utils.time import now

PEOPLE = [
    ("Asha Mehta", "violet", "Usually out with a camera"),
    ("Ravi Kapoor", "teal", "On the way"),
    ("Maya Chen", "rose", "Coffee and good books"),
    ("Daniel Park", "blue", "At work"),
    ("Zoya Ali", "orange", "Growing things"),
    ("Leo Miller", "indigo", "On a bike somewhere"),
    ("Nina Roy", "green", "Here for the weekend"),
    ("Sam Ellis", "gold", "Sketching"),
]
# Each line has a sender index, age in minutes and message text.
THREADS = [
    (
        "Weekend crew",
        [1, 2, 3],
        [
            (1, 1500, "Are we still on for the lake this weekend?"),
            (2, 1498, "Yes! I can bring the picnic mat."),
            (0, 1480, "I’ll pack some sandwiches."),
            (3, 52, "Just checked the forecast. Clear skies all morning ☀️"),
            (0, 45, "Perfect. Shall we meet by the old bridge?"),
            (1, 40, "That works for me. What time?"),
            (0, 23, "How about 8:30? We can grab coffee on the way."),
            (2, 12, "Count me in!"),
            (1, 4, "I’ll bring the camera 📷"),
        ],
    ),
    (
        None,
        [1],
        [
            (1, 1640, "Hey, did you get a chance to look at the photos?"),
            (0, 1625, "I did! The light in the last one is beautiful."),
            (1, 1623, "That’s my favorite too."),
            (1, 88, "I found a little print shop near the station."),
            (0, 81, "Do they do matte prints?"),
            (1, 74, "Yes, and they can frame them the same day."),
            (0, 48, "Let’s stop by after lunch then."),
            (1, 30, "Sounds good. I’ll meet you outside at two."),
            (0, 8, "See you there! 🙌"),
        ],
    ),
    (
        None,
        [2],
        [
            (0, 230, "Hey Maya, which book did you pick?"),
            (2, 18, "The one we saw at the market."),
            (2, 17, "I saved a copy for you too!"),
        ],
    ),
    (
        "Studio team",
        [3, 4, 5],
        [
            (4, 3100, "Sharing the new sketches tomorrow."),
            (3, 2880, "Looking forward to them!"),
            (0, 65, "The blue version looks great to me."),
        ],
    ),
    (
        None,
        [3],
        [
            (3, 245, "Coffee later?"),
            (0, 140, "After four works for me."),
            (3, 130, "Great, see you at the café."),
        ],
    ),
    (
        None,
        [4],
        [
            (0, 1750, "How are the tomatoes doing?"),
            (4, 1650, "The first ones are finally ripe 🍅"),
        ],
    ),
    (
        None,
        [5],
        [
            (5, 3050, "Want to ride the river trail?"),
            (0, 2850, "Yes! Let’s take the long route."),
        ],
    ),
    (None, [6], [(6, 6000, "Safe travels!"), (0, 5900, "Thanks Nina, just landed.")]),
]


def seed():
    initialize()
    with SessionLocal() as db, write(db):
        if users.get_by_phone(db, "+15550000001"):
            print("Demo account already exists. No changes made.")
            return
        people = []
        for index, (name, color, about) in enumerate(PEOPLE):
            phone = f"+1555000000{index + 1}"
            if users.get_by_phone(db, phone):
                raise ValueError(
                    "A demo number is already in use. Use a fresh demo database."
                )
            people.append(
                User(
                    phone_number=phone,
                    display_name=name,
                    avatar_url=color,
                    about=about,
                    last_seen_at=now() - timedelta(minutes=30 + index * 25),
                )
            )
        db.add_all(people)
        db.flush()
        ids = [p.id for p in people]
        for uid in ids[1:]:
            db.add(Contact(owner_id=ids[0], contact_user_id=uid))
            db.add(Contact(owner_id=uid, contact_user_id=ids[0]))
        for title, others, lines in THREADS:
            members = [0, *others]
            chat = Conversation(
                type="GROUP" if title else "DIRECT",
                created_by=ids[0],
                direct_key=None
                if title
                else ":".join(sorted([ids[0], ids[others[0]]])),
                created_at=now() - timedelta(days=7),
            )
            db.add(chat)
            db.flush()
            if title:
                db.add(
                    GroupDetail(
                        conversation_id=chat.id,
                        name=title,
                        avatar_url="indigo" if title == "Weekend crew" else "gold",
                        created_at=chat.created_at,
                    )
                )
            participants = {}
            for i in members:
                participants[i] = Participant(
                    conversation_id=chat.id,
                    user_id=ids[i],
                    role="ADMIN" if title and i == 0 else "MEMBER",
                    joined_at=chat.created_at,
                )
                db.add(participants[i])
            for sender, age, body in lines:
                timestamp = now() - timedelta(minutes=age)
                m = messages.create(
                    db,
                    chat.id,
                    ids[sender],
                    body,
                    new_id(),
                    [ids[i] for i in members if i != sender],
                )
                chat.last_message_at = m.created_at = timestamp
                for receipt in m.receipts:
                    receipt.delivered_at = timestamp
                    i = ids.index(receipt.user_id)
                    if i == 0 and age <= 18:
                        continue
                    receipt.read_at = timestamp
                    participants[i].last_read_sequence = m.sequence
                    participants[i].last_read_at = timestamp
        print("Created 8 fictional accounts and 8 conversations.")


if __name__ == "__main__":
    seed()
