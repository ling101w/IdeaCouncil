from pydantic import BaseModel, Field
from typing import List


class SingleReview(BaseModel):
    target_agent: str = Field(description="被评审的角色名称")
    strong_point: str = Field(description="对方最有价值的一点")
    weak_point: str = Field(description="对方最脆弱的一点")
    missing_assumption: str = Field(description="对方忽略了什么")


class PeerReview(BaseModel):
    agent_name: str = Field(description="发起评审的角色名称")
    reviews: List[SingleReview] = Field(description="对其他每个角色的评审")
    self_reflection: str = Field(description="自我反思：自己之前忽略了什么")
