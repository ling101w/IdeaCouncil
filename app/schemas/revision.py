from pydantic import BaseModel, Field
from typing import List


class AgentRevision(BaseModel):
    agent_name: str = Field(description="角色名称")
    revised_stance: str = Field(description="修正后的立场：more_positive / unchanged / more_conservative / more_negative / flipped")
    what_changed: List[str] = Field(description="改变了的观点列表")
    what_remains: List[str] = Field(description="仍然坚持的观点列表")
    reason_for_change: List[str] = Field(description="改变的原因列表")
