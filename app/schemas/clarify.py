from pydantic import BaseModel, Field
from typing import List


class ClarifiedIdea(BaseModel):
    target_user: str = Field(description="目标用户群体")
    problem_statement: str = Field(description="核心问题陈述")
    core_value: str = Field(description="核心价值主张")
    expected_outcome: str = Field(description="预期成果")
    constraints: List[str] = Field(description="约束条件列表")
    assumptions: List[str] = Field(description="假设条件列表")
