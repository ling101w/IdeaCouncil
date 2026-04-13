from pydantic import BaseModel, Field
from typing import List


class QuestionOption(BaseModel):
    value: str = Field(description="选项的值（英文或中文简短标识）")
    label: str = Field(description="选项的显示文字")


class ClarifyQuestion(BaseModel):
    key: str = Field(description="问题的唯一标识符，英文下划线格式，如 target_user")
    question: str = Field(description="问题的文字描述")
    type: str = Field(description="问题类型：select（单选）、multiselect（多选）、text（自由填写）")
    options: List[QuestionOption] = Field(description="选项列表，text 类型时为空列表")
    placeholder: str = Field(description="text 类型的填写提示；select/multiselect 时为空字符串")


class ClarifyQuestionsOutput(BaseModel):
    idea_summary: str = Field(description="用一句话概括你理解的这个产品想法")
    questions: List[ClarifyQuestion] = Field(description="3-5 个针对性追问，聚焦最关键的未知点")
