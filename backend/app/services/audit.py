import json
from app.database import prisma

async def write_log(
    action: str,
    entity_type: str,
    entity_id: str,
    details: dict,
    user_id: str,
    user_name: str = "",
):
    await prisma.auditlog.create(data={
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "details": json.dumps(details, default=str),
        "user_id": user_id,
        "user_name": user_name,
    })


async def get_user_name(user_id: str) -> str:
    user = await prisma.user.find_unique(where={"id": user_id})
    return user.email if user else ""
