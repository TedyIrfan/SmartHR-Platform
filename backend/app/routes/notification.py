from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from app.database import prisma
from app.middleware.auth import get_current_user

router = APIRouter(prefix="/api", tags=["notification"])


async def create_notification(user_id: str, title: str, message: str, notif_type: str = "info", link: str = ""):
    await prisma.notification.create(
        data={
            "user_id": user_id,
            "title": title,
            "message": message,
            "type": notif_type,
            "link": link,
        }
    )


@router.get("/notifications")
async def list_notifications(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    current_user: dict = Depends(get_current_user),
):
    skip = (page - 1) * limit
    items = await prisma.notification.find_many(
        where={"user_id": current_user["id"]},
        order={"created_at": "desc"},
        skip=skip,
        take=limit,
    )
    total = await prisma.notification.count(where={"user_id": current_user["id"]})
    unread = await prisma.notification.count(
        where={"user_id": current_user["id"], "is_read": False}
    )

    return {
        "data": [
            {
                "id": i.id, "title": i.title, "message": i.message,
                "type": i.type, "is_read": i.is_read, "link": i.link,
                "created_at": str(i.created_at),
            }
            for i in items
        ],
        "page": page, "limit": limit, "total": total, "unread": unread,
    }


@router.put("/notifications/read-all")
async def mark_all_read(current_user: dict = Depends(get_current_user)):
    await prisma.notification.update_many(
        where={"user_id": current_user["id"], "is_read": False},
        data={"is_read": True},
    )
    return {"message": "Semua notifikasi ditandai sudah dibaca"}


@router.put("/notifications/{notif_id}/read")
async def mark_read(notif_id: str, current_user: dict = Depends(get_current_user)):
    notif = await prisma.notification.find_unique(where={"id": notif_id})
    if not notif or notif.user_id != current_user["id"]:
        raise HTTPException(status_code=404, detail="Notifikasi tidak ditemukan")
    await prisma.notification.update(where={"id": notif_id}, data={"is_read": True})
    return {"message": "Dibaca"}


@router.get("/notifications/unread-count")
async def unread_count(current_user: dict = Depends(get_current_user)):
    count = await prisma.notification.count(where={"user_id": current_user["id"], "is_read": False})
    return {"count": count}
