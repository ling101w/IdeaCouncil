from pydantic import BaseModel, Field
from typing import List


class JudgeResult(BaseModel):
    final_decision: str = Field(description="最终裁决：proceed_with_narrow_mvp / proceed_with_pivot / do_not_proceed / need_more_validation")
    one_sentence_verdict: str = Field(description="一句话结论")
    consensus_points: List[str] = Field(description="共识点列表")
    major_disagreements: List[str] = Field(description="主要分歧列表")
    judge_rulings: List[str] = Field(description="Judge 裁决理由列表")
    top_risks_to_validate_first: List[str] = Field(description="最需要优先验证的风险")
    recommended_product_shape: str = Field(description="建议的产品形态")
    confidence: float = Field(description="信心指数 0-1", ge=0, le=1)
