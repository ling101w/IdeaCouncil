from fastapi import APIRouter, HTTPException, Depends
from app.api.deps import require_user
from app.services.user_store import save_report, list_reports, get_report

router = APIRouter()


@router.post("")
async def save_user_report(body: dict, username: str = Depends(require_user)):
    report_id = save_report(username, body)
    return {"report_id": report_id}


@router.get("")
async def get_user_reports(username: str = Depends(require_user)):
    return list_reports(username)


@router.get("/{report_id}")
async def get_user_report(report_id: str, username: str = Depends(require_user)):
    report = get_report(username, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="报告不存在")
    return report
