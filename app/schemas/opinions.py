from pydantic import BaseModel, Field
from typing import List


class AgentOpinion(BaseModel):
    agent_name: str = Field(description="角色名称，如 user_value_officer, product_manager, business_officer, growth_officer, execution_officer")
    overall_stance: str = Field(description="总体立场：strongly_positive / cautiously_positive / neutral / cautiously_negative / strongly_negative")
    top_strengths: List[str] = Field(description="该 idea 最大的 2-3 个优点")
    top_risks: List[str] = Field(description="该 idea 最大的 2-3 个风险")
    key_questions: List[str] = Field(description="该角色最想追问的 2-3 个关键问题")
    recommendation: str = Field(description="该角色的具体建议，一句话")
    confidence: float = Field(description="信心指数 0-1", ge=0, le=1)
