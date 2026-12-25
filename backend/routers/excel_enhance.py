import base64
from typing import List, Dict, Any
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from services.excel_interactive_rankings import enhance_rankings_workbook_bytes

router = APIRouter(prefix="/api/reports", tags=["reports-excel"])


class EnhanceRankingsPayload(BaseModel):
    xlsx_base64: str
    sheets: List[Dict[str, Any]] = []
    mastery_pivot_rows: List[Dict[str, Any]] = []
    scope_label: str = ""
    add_charts: bool = False
    add_hyperlinks: bool = False


@router.post("/enhance-rankings-excel")
def api_enhance_rankings_excel(payload: EnhanceRankingsPayload):
    if not payload.xlsx_base64:
        raise HTTPException(status_code=400, detail="Thiếu dữ liệu file Excel")
    try:
        raw_bytes = base64.b64decode(payload.xlsx_base64)
        enhanced = enhance_rankings_workbook_bytes(
            raw_bytes,
            payload.sheets,
            mastery_pivot_rows=payload.mastery_pivot_rows,
            scope_label=payload.scope_label,
            add_charts=payload.add_charts,
            add_hyperlinks=payload.add_hyperlinks,
        )
        return Response(
            content=enhanced,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Không thể tăng cường báo cáo Excel: {e}")
