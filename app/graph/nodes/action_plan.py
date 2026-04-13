import json
from app.graph.state import AppState
from app.services.llm import call_llm
from app.schemas.action_plan import ActionPlan

ACTION_PLAN_PROMPT = """根据 Judge 的裁决，生成具体的行动计划。

Judge 裁决结果：
{judge_result}

澄清后的想法：
{clarified_idea}

修正后的观点：
{revisions}

请生成：
1. mvp_features: MVP 功能清单（具体、可执行）
2. do_not_build_yet: 暂不构建的功能清单
3. validation_tasks: 用户验证任务列表
4. next_7_days_plan: 7 天开发计划（每天具体做什么）
5. demo_pitch: demo 展示话术（30 秒能说清楚）

注意：
- 功能清单必须具体，不能写"前端页面"，要写"idea 输入表单页"
- 7 天计划必须可执行，每天有明确产出
- 不做清单要写清楚为什么不做
- demo 话术要能打动人"""


def action_plan_node(state: AppState) -> dict:
    prompt = ACTION_PLAN_PROMPT.format(
        judge_result=json.dumps(state["judge_result"], ensure_ascii=False, indent=2),
        clarified_idea=json.dumps(state["clarified_idea"], ensure_ascii=False, indent=2),
        revisions=json.dumps(state["revisions"], ensure_ascii=False, indent=2),
    )
    result = call_llm(prompt, ActionPlan, temperature=0.3)
    return {
        "action_plan": result.model_dump(),
        "current_step": "action_plan",
    }
