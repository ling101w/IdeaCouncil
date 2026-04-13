import json
import asyncio
import threading
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from app.graph.builder import build_graph
from app.services.llm import call_llm, load_prompt, format_prompt
from app.schemas.clarify_questions import ClarifyQuestionsOutput
from app.graph.characters import CHARACTER_REGISTRY

router = APIRouter()


class ClarifyRequest(BaseModel):
    raw_idea: str = Field(description="用户原始产品想法")
    user_goal: str = Field(default="未指定", description="用户目标")


class PreviewRequest(BaseModel):
    raw_idea: str = Field(description="用户原始产品想法")
    user_goal: str = Field(default="未指定", description="用户目标")
    user_constraints: list[str] = Field(default_factory=list)
    clarification_answers: dict[str, str] = Field(default_factory=dict)
    user_corrections: str = Field(default="", description="用户对初步方案的修正或补充")


class IdeaRequest(BaseModel):
    raw_idea: str = Field(description="用户原始产品想法")
    user_goal: str = Field(default="未指定", description="用户目标：创业/比赛/作品集")
    user_constraints: list[str] = Field(default_factory=list, description="用户约束条件")
    clarification_answers: dict[str, str] = Field(default_factory=dict, description="用户对追问的回答")
    selected_characters: list[str] = Field(default_factory=list, description="用户选择的人物评审官")


class StepEvent(BaseModel):
    step: str
    data: dict


@router.get("/characters")
async def list_characters():
    return [{"key": k, **{f: v for f, v in info.items() if f != "prompt_file"}} for k, info in CHARACTER_REGISTRY.items()]


@router.post("/clarify")
async def get_clarify_questions(request: ClarifyRequest):
    template = load_prompt("clarify_questions")
    prompt = format_prompt(template, raw_idea=request.raw_idea, user_goal=request.user_goal)
    try:
        result = await asyncio.to_thread(call_llm, prompt, ClarifyQuestionsOutput, 0.5)
        return result.model_dump()
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/clarify/preview")
async def clarify_preview(request: PreviewRequest):
    from app.schemas.clarify import ClarifiedIdea
    template = load_prompt("clarify")
    answers = request.clarification_answers
    answers_text = "\n".join([f"- {k}: {v}" for k, v in answers.items()]) if answers else "（用户未提供补充信息）"
    if request.user_corrections:
        answers_text += f"\n\n用户对初步方案的修正/补充：\n{request.user_corrections}"
    prompt = format_prompt(
        template,
        raw_idea=request.raw_idea,
        user_goal=request.user_goal,
        user_constraints=", ".join(request.user_constraints) if request.user_constraints else "未指定",
        clarification_answers=answers_text,
    )
    try:
        result = await asyncio.to_thread(call_llm, prompt, ClarifiedIdea, 0.3)
        return result.model_dump()
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/review")
async def review_idea(request: IdeaRequest):
    graph = build_graph()
    initial_state = {
        "raw_idea": request.raw_idea,
        "user_goal": request.user_goal,
        "user_constraints": request.user_constraints,
        "clarification_answers": request.clarification_answers,
        "selected_characters": request.selected_characters,
    }
    try:
        result = await asyncio.to_thread(graph.invoke, initial_state)
        return {"status": "success", "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/review/stream")
async def review_idea_stream(request: IdeaRequest):
    graph = build_graph()
    initial_state = {
        "raw_idea": request.raw_idea,
        "user_goal": request.user_goal,
        "user_constraints": request.user_constraints,
        "clarification_answers": request.clarification_answers,
        "selected_characters": request.selected_characters,
    }

    step_names = {
        "clarify_idea": "澄清想法",
        "first_opinions": "多角色评审",
        "peer_review": "互相质疑",
        "revision": "修正观点",
        "judge_synthesis": "Judge 裁决",
        "action_plan": "行动方案",
    }

    async def event_generator():
        queue: asyncio.Queue = asyncio.Queue()
        loop = asyncio.get_event_loop()

        def run_graph():
            try:
                for output in graph.stream(initial_state):
                    asyncio.run_coroutine_threadsafe(queue.put(("event", output)), loop).result()
                asyncio.run_coroutine_threadsafe(queue.put(("done", None)), loop).result()
            except Exception as e:
                asyncio.run_coroutine_threadsafe(queue.put(("error", str(e))), loop).result()

        thread = threading.Thread(target=run_graph, daemon=True)
        thread.start()

        while True:
            kind, value = await queue.get()
            if kind == "done":
                yield f"data: {json.dumps({'step': 'done', 'label': '完成', 'data': {}}, ensure_ascii=False)}\n\n"
                break
            elif kind == "error":
                yield f"data: {json.dumps({'step': 'error', 'label': '错误', 'data': {'error': value}}, ensure_ascii=False)}\n\n"
                break
            else:
                for node_name, node_output in value.items():
                    step_label = step_names.get(node_name, node_name)
                    event_data = {
                        "step": node_name,
                        "label": step_label,
                        "data": node_output,
                    }
                    yield f"data: {json.dumps(event_data, ensure_ascii=False)}\n\n"

    sse_headers = {
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
        "Connection": "keep-alive",
    }
    return StreamingResponse(event_generator(), media_type="text/event-stream", headers=sse_headers)


@router.get("/health")
async def health():
    return {"status": "ok"}
