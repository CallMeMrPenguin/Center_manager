from typing import List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from services.zalo_service import (
    list_zalo_contacts,
    create_zalo_contact,
    update_zalo_contact,
    delete_zalo_contact,
    import_class_parents_to_zalo,
    get_zalo_desktop_status,
    send_session_jpg_via_zalo,
)

router = APIRouter(prefix="/api/zalo", tags=["zalo"])


class ZaloContactPayload(BaseModel):
    name: str
    phone: str = ""
    contact_type: str = "phone"
    class_id: Optional[int] = None
    notes: str = ""


class ZaloSendPayload(BaseModel):
    contact_ids: List[int] = []
    image_base64: str
    filename_hint: str = "Bao_Cao_Buoi_Hoc"
    caption: str = ""
    auto_send: bool = True


@router.get("/status")
def api_zalo_status():
    return get_zalo_desktop_status()


@router.get("/contacts")
def api_list_zalo_contacts(class_id: Optional[int] = None):
    return list_zalo_contacts(class_id=class_id)


@router.post("/contacts")
def api_create_zalo_contact(payload: ZaloContactPayload):
    try:
        return create_zalo_contact(payload.dict())
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/contacts/{contact_id}")
def api_update_zalo_contact(contact_id: int, payload: ZaloContactPayload):
    try:
        return update_zalo_contact(contact_id, payload.dict())
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/contacts/{contact_id}")
def api_delete_zalo_contact(contact_id: int):
    deleted = delete_zalo_contact(contact_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Không tìm thấy liên hệ")
    return {"status": "success", "deleted": True}


@router.post("/import-class-parents/{class_id}")
def api_import_class_parents(class_id: int):
    return import_class_parents_to_zalo(class_id)


@router.post("/send")
def api_send_zalo(payload: ZaloSendPayload):
    try:
        return send_session_jpg_via_zalo(
            contact_ids=payload.contact_ids,
            image_base64=payload.image_base64,
            filename_hint=payload.filename_hint,
            caption=payload.caption,
            auto_send=payload.auto_send,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
