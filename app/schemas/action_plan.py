from pydantic import BaseModel, Field
from typing import List


class ActionPlan(BaseModel):
    mvp_features: List[str] = Field(description="MVP 功能清单")
    do_not_build_yet: List[str] = Field(description="暂不构建的功能清单")
    validation_tasks: List[str] = Field(description="用户验证任务列表")
    next_7_days_plan: List[str] = Field(description="7 天开发计划")
    demo_pitch: str = Field(description="demo 展示话术")
