const API_BASE = 'http://localhost:8000/api';

// ── 状态 ──────────────────────────────────────────────────────────────────────
let currentIdea = '';
let currentGoal = '';
let currentConstraints = [];
let currentAnswers = {};
let currentCharMode = 'role';
let selectedChars = [];
let fullResult = {};

// ── 公共工具 ──────────────────────────────────────────────────────────────────
document.querySelectorAll('.tag').forEach(tag => {
    tag.addEventListener('click', () => tag.classList.toggle('selected'));
});

// ── 人物选择器 ────────────────────────────────────────────────────────────────
async function loadCharacters() {
    try {
        const resp = await fetch(`${API_BASE}/characters`);
        const list = await resp.json();
        const container = document.getElementById('char-cards');
        container.innerHTML = list.map(c => `
            <div class="char-card" data-key="${c.key}" onclick="toggleChar(this,'${c.key}')">
                <div class="char-emoji">${c.emoji}</div>
                <div class="char-name">${c.name}</div>
                <div class="char-title">${c.title}</div>
                <div class="char-focus">${c.focus}</div>
            </div>`).join('');
        container.innerHTML += '<div class="char-count" id="char-count">已选 <span>0</span> / 6 （最少选 2 位）</div>';
    } catch (e) { /* fail silently */ }
}

function setCharMode(mode) {
    currentCharMode = mode;
    document.getElementById('btn-mode-role').classList.toggle('active', mode === 'role');
    document.getElementById('btn-mode-char').classList.toggle('active', mode === 'character');
    document.getElementById('char-picker').classList.toggle('hidden', mode === 'role');
    if (mode === 'character' && !document.getElementById('char-cards').children.length) {
        loadCharacters();
    }
}

function toggleChar(el, key) {
    if (el.classList.contains('selected')) {
        el.classList.remove('selected');
        selectedChars = selectedChars.filter(k => k !== key);
    } else {
        if (selectedChars.length >= 5) return;
        el.classList.add('selected');
        selectedChars.push(key);
    }
    const countEl = document.getElementById('char-count');
    if (countEl) countEl.innerHTML = `已选 <span>${selectedChars.length}</span> / 6 （最少选 2 位）`;
    document.querySelectorAll('.char-card:not(.selected)').forEach(c => {
        c.classList.toggle('disabled', selectedChars.length >= 5);
    });
}

function getSelectedConstraints() {
    return [...document.querySelectorAll('.tag.selected')].map(t => t.dataset.value);
}

function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function updateStepBar(completedStep) {
    const steps = ['clarify_idea', 'first_opinions', 'peer_review', 'revision', 'judge_synthesis', 'action_plan'];
    const idx = steps.indexOf(completedStep);
    document.querySelectorAll('.step-item').forEach((item, i) => {
        item.classList.remove('active', 'done');
        if (i <= idx) item.classList.add('done');
        else if (i === idx + 1) item.classList.add('active');
    });
}

const stepDescriptions = {
    clarify_idea: '正在整合你的回答，提炼核心问题和目标用户...',
    first_opinions: '五位评审官正在独立分析，他们互相看不到对方的回答...',
    peer_review: '评审官们正在互相挑刺，指出对方的漏洞...',
    revision: '评审官们正在根据批评修正自己的观点...',
    judge_synthesis: 'Judge 正在综合所有意见，做出最终裁决...',
    action_plan: '正在生成具体的行动计划和 MVP 建议...',
};

const agentNames = {
    user_value_officer: '用户价值官',
    product_manager: '产品经理',
    business_officer: '商业官',
    growth_officer: '增长官',
    execution_officer: '执行官',
    paul_graham: 'Paul Graham',
    steve_jobs: 'Steve Jobs',
    elon_musk: 'Elon Musk',
    charlie_munger: 'Charlie Munger',
    naval_ravikant: 'Naval Ravikant',
    nassim_taleb: 'Nassim Taleb',
};

function stanceClass(stance) {
    if (stance.includes('positive') && !stance.includes('cautious')) return 'stance-positive';
    if (stance.includes('positive')) return 'stance-cautious';
    if (stance.includes('negative')) return 'stance-negative';
    return 'stance-neutral';
}

function stanceLabel(stance) {
    const map = {
        'strongly_positive': '强烈支持',
        'cautiously_positive': '谨慎支持',
        'neutral': '中立',
        'cautiously_negative': '谨慎反对',
        'strongly_negative': '强烈反对',
    };
    return map[stance] || stance;
}

// ── 步骤一：分析想法 → 澄清页 ─────────────────────────────────────────────────
async function analyzeIdea() {
    const idea = document.getElementById('idea-input').value.trim();
    if (!idea) { alert('请输入你的产品想法'); return; }
    if (currentCharMode === 'character' && selectedChars.length < 2) {
        alert('人物评审团模式需要至少选择 2 位人物'); return;
    }

    currentIdea = idea;
    currentGoal = document.getElementById('goal-select').value;
    currentConstraints = getSelectedConstraints();

    const btn = document.getElementById('btn-start');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> 分析中...';

    document.getElementById('clarify-summary-box').innerHTML = '';
    document.getElementById('clarify-questions-container').innerHTML =
        '<div class="clarify-loading"><span class="spinner" style="width:32px;height:32px;border-width:3px;"></span><p>正在分析你的想法...</p></div>';
    showPage('page-clarify');

    try {
        const resp = await fetch(`${API_BASE}/clarify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ raw_idea: currentIdea, user_goal: currentGoal }),
        });
        if (!resp.ok) {
            const errBody = await resp.json().catch(() => ({}));
            throw new Error(`HTTP ${resp.status}: ${errBody.detail || JSON.stringify(errBody)}`);
        }
        const data = await resp.json();
        renderClarifyPage(data);
    } catch (e) {
        alert('分析失败: ' + e.message);
        showPage('page-input');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '分析想法 →';
    }
}

function renderClarifyPage(data) {
    document.getElementById('clarify-summary-box').innerHTML =
        `<strong>我的理解：</strong>${data.idea_summary || ''}`;

    const container = document.getElementById('clarify-questions-container');
    container.innerHTML = (data.questions || []).map((q, i) => {
        if (q.type === 'text') {
            return `<div class="clarify-q" data-key="${q.key}" data-type="text">
                <div class="q-label">${i + 1}. ${q.question}</div>
                <input type="text" placeholder="${q.placeholder || '请输入...'}">
            </div>`;
        }
        const multi = q.type === 'multiselect';
        const opts = (q.options || []).map(o =>
            `<span class="q-option" data-value="${o.value}" onclick="toggleOption(this,${multi})">${o.label}</span>`
        ).join('');
        const hint = multi ? ' <span style="color:#94a3b8;font-size:0.8rem;font-weight:400;">（可多选）</span>' : '';
        return `<div class="clarify-q" data-key="${q.key}" data-type="${q.type}">
            <div class="q-label">${i + 1}. ${q.question}${hint}</div>
            <div class="q-options">${opts}</div>
        </div>`;
    }).join('');

    document.getElementById('btn-submit-clarify').disabled = false;
}

function toggleOption(el, multiSelect) {
    if (!multiSelect) {
        el.closest('.q-options').querySelectorAll('.q-option').forEach(o => o.classList.remove('selected'));
    }
    el.classList.toggle('selected');
}

function getClarifyAnswers() {
    const answers = {};
    document.querySelectorAll('.clarify-q').forEach(qEl => {
        const key = qEl.dataset.key;
        const type = qEl.dataset.type;
        if (type === 'text') {
            const val = qEl.querySelector('input').value.trim();
            if (val) answers[key] = val;
        } else if (type === 'select') {
            const sel = qEl.querySelector('.q-option.selected');
            if (sel) answers[key] = sel.dataset.value;
        } else if (type === 'multiselect') {
            const vals = [...qEl.querySelectorAll('.q-option.selected')].map(o => o.dataset.value);
            if (vals.length) answers[key] = vals.join(', ');
        }
    });
    return answers;
}

// ── 步骤二：提交澄清 → 预览页 ────────────────────────────────────────────────
async function submitClarification() {
    currentAnswers = getClarifyAnswers();
    document.getElementById('btn-submit-clarify').disabled = true;
    document.getElementById('preview-plan-box').innerHTML =
        '<div class="clarify-loading"><span class="spinner" style="width:32px;height:32px;border-width:3px;"></span><p>正在生成初步方案...</p></div>';
    document.getElementById('corrections-input').value = '';
    showPage('page-preview');
    await loadPreview('');
}

function backToClarify() {
    showPage('page-clarify');
    document.getElementById('btn-submit-clarify').disabled = false;
}

async function loadPreview(corrections) {
    document.getElementById('btn-reiterate').disabled = true;
    document.getElementById('btn-start-review').disabled = true;
    try {
        const resp = await fetch(`${API_BASE}/clarify/preview`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                raw_idea: currentIdea,
                user_goal: currentGoal,
                user_constraints: currentConstraints,
                clarification_answers: currentAnswers,
                user_corrections: corrections,
            }),
        });
        if (!resp.ok) {
            const err = await resp.json().catch(() => ({}));
            throw new Error(`HTTP ${resp.status}: ${err.detail || ''}`);
        }
        const data = await resp.json();
        renderPreviewPage(data);
    } catch (e) {
        alert('生成方案失败: ' + e.message);
        showPage('page-clarify');
        document.getElementById('btn-submit-clarify').disabled = false;
    }
}

function renderPreviewPage(data) {
    const fields = [
        { key: 'target_user',       icon: '👤', label: '目标用户' },
        { key: 'problem_statement', icon: '🎯', label: '核心问题' },
        { key: 'core_value',        icon: '💎', label: '核心价值' },
        { key: 'expected_outcome',  icon: '📈', label: '预期效果' },
        { key: 'constraints',       icon: '⚠️', label: '约束条件' },
        { key: 'assumptions',       icon: '💭', label: '隐含假设' },
    ];
    document.getElementById('preview-plan-box').innerHTML = `<div class="preview-plan">${
        fields.map(f => {
            const val = data[f.key];
            if (!val || (Array.isArray(val) && !val.length)) return '';
            const display = Array.isArray(val)
                ? val.map(v => `<span class="preview-tag">${v}</span>`).join('')
                : `<span>${val}</span>`;
            return `<div class="preview-field">
                <div class="preview-label">${f.icon} ${f.label}</div>
                <div class="preview-value">${display}</div>
            </div>`;
        }).join('')
    }</div>`;
    document.getElementById('btn-reiterate').disabled = false;
    document.getElementById('btn-start-review').disabled = false;
}

async function reiteratePreview() {
    const corrections = document.getElementById('corrections-input').value.trim();
    document.getElementById('preview-plan-box').innerHTML =
        '<div class="clarify-loading"><span class="spinner" style="width:32px;height:32px;border-width:3px;"></span><p>正在优化方案...</p></div>';
    await loadPreview(corrections);
    document.getElementById('corrections-input').value = '';
}

async function startReviewFromPreview() {
    document.getElementById('btn-start-review').disabled = true;
    fullResult = { raw_idea: currentIdea, user_goal: currentGoal, user_constraints: currentConstraints };
    showPage('page-process');
    document.querySelectorAll('.step-item').forEach(item => item.classList.remove('active', 'done'));
    document.querySelector('.step-item[data-step="clarify_idea"]')?.classList.add('active');
    document.getElementById('step-detail').innerHTML = '<div class="loading-text"><span class="spinner"></span> 等待开始...</div>';
    await runReviewStream(currentAnswers);
}

async function runReviewStream(answers) {
    try {
        const resp = await fetch(`${API_BASE}/review/stream`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                raw_idea: currentIdea,
                user_goal: currentGoal,
                user_constraints: currentConstraints,
                clarification_answers: answers,
                selected_characters: currentCharMode === 'character' ? selectedChars : [],
            }),
        });

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                try {
                    const event = JSON.parse(line.slice(6));
                    if (event.step === 'done') { renderResult(); return; }
                    if (event.step === 'error') {
                        alert('评审出错: ' + (event.data.error || '未知错误'));
                        showPage('page-preview');
                        document.getElementById('btn-start-review').disabled = false;
                        return;
                    }
                    updateStepBar(event.step);
                    if (event.data && Object.keys(event.data).length > 0) {
                        renderStepDetail(event.step, event.data);
                    } else {
                        document.getElementById('step-detail').innerHTML =
                            `<h3>${event.label}</h3><p style="color:#94a3b8;margin-top:8px;"><span class="spinner"></span> ${stepDescriptions[event.step] || '处理中...'}</p>`;
                    }
                    if (event.data) {
                        if (event.data.clarified_idea) fullResult.clarified_idea = event.data.clarified_idea;
                        if (event.data.first_opinions) fullResult.first_opinions = event.data.first_opinions;
                        if (event.data.peer_reviews) fullResult.peer_reviews = event.data.peer_reviews;
                        if (event.data.revisions) fullResult.revisions = event.data.revisions;
                        if (event.data.judge_result) fullResult.judge_result = event.data.judge_result;
                        if (event.data.action_plan) fullResult.action_plan = event.data.action_plan;
                    }
                } catch (e) { /* skip non-json */ }
            }
        }
    } catch (e) {
        alert('连接失败: ' + e.message);
        showPage('page-preview');
        document.getElementById('btn-start-review').disabled = false;
    }
}

function renderStepDetail(step, data) {
    const el = document.getElementById('step-detail');
    switch (step) {
        case 'clarify_idea': {
            const ci = data.clarified_idea || {};
            el.innerHTML = `
                <div class="step-done-badge">✓ 想法已澄清</div>
                <div class="step-field-list">
                    <div class="step-kv"><span class="step-kv-label">目标用户</span><span class="step-kv-val">${ci.target_user || '-'}</span></div>
                    <div class="step-kv"><span class="step-kv-label">核心问题</span><span class="step-kv-val">${ci.problem_statement || '-'}</span></div>
                    <div class="step-kv"><span class="step-kv-label">核心价值</span><span class="step-kv-val">${ci.core_value || '-'}</span></div>
                </div>`;
            break;
        }
        case 'first_opinions': {
            const ops = data.first_opinions || [];
            el.innerHTML = `<div class="step-done-badge">✓ 独立评审完成 — 各评审官正在亮牌</div>
                <div class="chat-bubbles" id="bubbles-opinions"></div>`;
            const container = document.getElementById('bubbles-opinions');
            ops.forEach((op, i) => {
                setTimeout(() => {
                    const s = op.overall_stance || 'neutral';
                    const div = document.createElement('div');
                    div.className = 'agent-bubble';
                    div.style.animationDelay = '0ms';
                    const initial = (agentNames[op.agent_name] || op.agent_name).charAt(0);
                    div.innerHTML = `
                        <div class="bubble-avatar">${initial}</div>
                        <div class="bubble-content">
                            <div class="bubble-name">${agentNames[op.agent_name] || op.agent_name}
                                <span class="agent-stance ${stanceClass(s)}" style="font-size:0.78rem;margin-left:8px;">${stanceLabel(s)}</span>
                            </div>
                            ${(op.top_strengths||[]).slice(0,2).map(v=>`<div class="bubble-mini-point">✅ ${v}</div>`).join('')}
                            ${(op.top_risks||[]).slice(0,2).map(v=>`<div class="bubble-mini-point">⚠️ ${v}</div>`).join('')}
                        </div>`;
                    container.appendChild(div);
                    container.scrollTop = container.scrollHeight;
                }, i * 420);
            });
            break;
        }
        case 'peer_review': {
            const reviews = data.peer_reviews || [];
            el.innerHTML = `<div class="step-done-badge">✓ 互相质疑完成</div>
                <div class="chat-bubbles" id="bubbles-review"></div>`;
            const container = document.getElementById('bubbles-review');
            reviews.slice(0, 6).forEach((r, i) => {
                setTimeout(() => {
                    const div = document.createElement('div');
                    div.className = 'peer-row';
                    div.innerHTML = `
                        <div class="peer-arrow">${agentNames[r.reviewer]||r.reviewer} →</div>
                        <div class="peer-body">
                            <div class="peer-target">质疑 ${agentNames[r.target_agent]||r.target_agent}</div>
                            <div class="peer-challenge">${(r.key_challenges||[]).slice(0,1).join(' ')}</div>
                        </div>`;
                    container.appendChild(div);
                    container.scrollTop = container.scrollHeight;
                }, i * 380);
            });
            break;
        }
        case 'revision': {
            const revs = data.revisions || [];
            el.innerHTML = `<div class="step-done-badge">✓ 观点已修正</div>
                <div class="chat-bubbles" id="bubbles-rev"></div>`;
            const container = document.getElementById('bubbles-rev');
            revs.forEach((r, i) => {
                setTimeout(() => {
                    const div = document.createElement('div');
                    div.className = 'agent-bubble';
                    const s = r.revised_stance || 'neutral';
                    const initial = (agentNames[r.agent_name] || r.agent_name).charAt(0);
                    div.innerHTML = `
                        <div class="bubble-avatar" style="background:linear-gradient(135deg,#7c3aed,#a78bfa);">${initial}</div>
                        <div class="bubble-content">
                            <div class="bubble-name">${agentNames[r.agent_name]||r.agent_name}
                                <span class="agent-stance ${stanceClass(s)}" style="font-size:0.78rem;margin-left:8px;">${stanceLabel(s)}</span>
                            </div>
                            ${(r.what_changed||[]).slice(0,1).map(v=>`<div class="bubble-mini-point">🔄 ${v}</div>`).join('')}
                        </div>`;
                    container.appendChild(div);
                    container.scrollTop = container.scrollHeight;
                }, i * 380);
            });
            break;
        }
        case 'judge_synthesis': {
            const j = data.judge_result || {};
            const dec = j.final_decision || '';
            let vc = 'verdict-validate', decLabel = '全面验证', icon = '🔬';
            if (dec.includes('proceed_with_narrow')) { vc = 'verdict-proceed'; decLabel = '聚焦推进'; icon = '🎯'; }
            else if (dec.includes('proceed_with_broad')) { vc = 'verdict-proceed'; decLabel = 'Continue'; icon = '✅'; }
            else if (dec.includes('pivot')) { vc = 'verdict-pivot'; decLabel = 'Pivot 转型'; icon = '🔄'; }
            else if (dec.includes('do_not')) { vc = 'verdict-no'; decLabel = 'Pause 暂缓'; icon = '⏸'; }
            el.innerHTML = `
                <div class="step-done-badge">✓ 裁决完成</div>
                <div class="judge-anim-card ${vc}">
                    <div class="judge-anim-icon">${icon}</div>
                    <div class="judge-anim-decision">${decLabel}</div>
                    <div class="judge-anim-text">${j.one_sentence_verdict||'-'}</div>
                </div>
                <div id="consensus-list"></div>`;
            const cl = document.getElementById('consensus-list');
            (j.consensus_points||[]).slice(0,4).forEach((c, i) => {
                setTimeout(() => {
                    const div = document.createElement('div');
                    div.className = 'consensus-anim';
                    div.textContent = '✅ ' + c;
                    cl.appendChild(div);
                }, 600 + i * 250);
            });
            break;
        }
        case 'action_plan': {
            const p = data.action_plan || {};
            el.innerHTML = `
                <div class="step-done-badge">✓ 方案已生成，即将展示完整报告</div>
                <div style="margin-top:10px;">${(p.mvp_features||[]).slice(0,3).map(f=>`<div style="color:#4ade80;padding:3px 0;font-size:0.9rem;">• ${f}</div>`).join('')}</div>`;
            break;
        }
        default:
            el.innerHTML = `<h3 style="color:#60a5fa;">${step}</h3><p style="color:#94a3b8;margin-top:8px;"><span class="spinner"></span> 处理中...</p>`;
    }
}

function calculateRiskScores(result) {
    const stanceRisk = { strongly_positive:1.5, cautiously_positive:3.5, neutral:5, cautiously_negative:7, strongly_negative:9 };
    const agentDim = { user_value_officer:'用户价值', product_manager:'差异化', execution_officer:'执行难度', business_officer:'商业化', growth_officer:'增长难度' };
    const revisions = result.revisions || [];
    const opinions = result.first_opinions || [];
    return Object.entries(agentDim).map(([agent, label]) => {
        const rev = revisions.find(r => r.agent_name === agent);
        const op = opinions.find(o => o.agent_name === agent);
        const stance = rev?.revised_stance || op?.overall_stance || 'neutral';
        const score = stanceRisk[stance] || 5;
        return { label, score };
    });
}

function renderResult() {
    showPage('page-result');
    const d = fullResult;
    const judge = d.judge_result || {};
    const plan = d.action_plan || {};
    const opinions = d.first_opinions || [];
    const revisions = d.revisions || [];
    const ci = d.clarified_idea || {};
    const decision = judge.final_decision || '';

    // ── 决策卡 ─────────────────────────────────────────────────
    let dcClass = 'verdict-validate', dcLabel = '全面验证', dcIcon = '🔬';
    if (decision.includes('proceed_with_narrow'))  { dcClass = 'verdict-proceed'; dcLabel = 'Continue — 聚焦推进'; dcIcon = '🎯'; }
    else if (decision.includes('proceed_with_broad')) { dcClass = 'verdict-proceed'; dcLabel = 'Continue — 全面推进'; dcIcon = '✅'; }
    else if (decision.includes('pivot'))           { dcClass = 'verdict-pivot';   dcLabel = 'Pivot — 方向转型';   dcIcon = '🔄'; }
    else if (decision.includes('do_not'))          { dcClass = 'verdict-no';      dcLabel = 'Pause — 暂缓执行';  dcIcon = '⏸'; }
    const conf = Math.round((judge.confidence || 0.7) * 100);
    document.getElementById('decision-card').className = 'decision-card ' + dcClass;
    document.getElementById('decision-card').innerHTML = `
        <div class="dc-icon">${dcIcon}</div>
        <div class="dc-body">
            <div class="dc-label">最终裁决</div>
            <div class="dc-decision">${dcLabel}</div>
            <div class="dc-verdict">${judge.one_sentence_verdict || '-'}</div>
            <div class="dc-conf">
                <span class="dc-conf-label">置信度 ${conf}%</span>
                <div class="dc-conf-bar"><div class="dc-conf-fill" style="width:${conf}%"></div></div>
            </div>
        </div>`;

    // ── 风险雷达条形图 ───────────────────────────────────────────
    const risks = calculateRiskScores(d);
    document.getElementById('risk-bars').innerHTML = risks.map(({ label, score }) => {
        const pct = (score / 10) * 100;
        const cls = score <= 3.5 ? 'risk-low' : score <= 6.5 ? 'risk-mid' : 'risk-high';
        const riskText = score <= 3.5 ? '低风险' : score <= 6.5 ? '中等' : '高风险';
        return `<div class="bar-row">
            <div class="bar-label">${label}</div>
            <div class="bar-track"><div class="bar-fill ${cls}" style="width:0%" data-w="${pct}%">${riskText}</div></div>
            <div class="bar-score">${score.toFixed(1)}</div>
        </div>`;
    }).join('');
    requestAnimationFrame(() => requestAnimationFrame(() => {
        document.querySelectorAll('.bar-fill').forEach(b => { b.style.width = b.dataset.w; });
    }));

    // ── 冲突矩阵 ─────────────────────────────────────────────────
    const consensus = judge.consensus_points || [];
    const disputes  = judge.major_disagreements || [];
    document.getElementById('conflict-matrix').innerHTML = `
        <div class="conflict-col consensus">
            <h4>✅ 共识点</h4>
            ${consensus.length ? consensus.map(c=>`<div class="conflict-item">${c}</div>`).join('') : '<div class="conflict-item" style="color:#64748b;">暂无共识记录</div>'}
        </div>
        <div class="conflict-col dispute">
            <h4>⚡ 争议点</h4>
            ${disputes.length ? disputes.map(c=>`<div class="conflict-item">${c}</div>`).join('') : '<div class="conflict-item" style="color:#64748b;">评审官意见较一致</div>'}
        </div>`;

    // ── Idea 梳理 ─────────────────────────────────────────────────
    document.getElementById('summary-content').innerHTML = `
        <div style="margin-bottom:12px;"><strong>目标用户：</strong>${ci.target_user || '-'}</div>
        <div style="margin-bottom:12px;"><strong>核心问题：</strong>${ci.problem_statement || '-'}</div>
        <div><strong>核心价值：</strong>${ci.core_value || '-'}</div>`;

    // ── 评审官观点 ────────────────────────────────────────────────
    document.getElementById('opinions-content').innerHTML = opinions.map(op => {
        const rev = revisions.find(r => r.agent_name === op.agent_name) || {};
        const stance = rev.revised_stance || op.overall_stance;
        const conf2 = rev.confidence || op.confidence || 0;
        return `<div class="agent-card">
            <div class="agent-name">${agentNames[op.agent_name] || op.agent_name}</div>
            <div class="agent-stance ${stanceClass(stance)}">${stanceLabel(stance)} · 信心 ${(conf2*100).toFixed(0)}%</div>
            <div class="confidence-bar"><div class="confidence-fill" style="width:${conf2*100}%;background:linear-gradient(90deg,#3b82f6,#8b5cf6);"></div></div>
            <ul class="strengths">${(op.top_strengths||[]).map(s=>`<li>${s}</li>`).join('')}</ul>
            <ul class="risks">${(op.top_risks||[]).map(s=>`<li>${s}</li>`).join('')}</ul>
            <ul class="questions">${(op.key_questions||[]).map(s=>`<li>${s}</li>`).join('')}</ul>
            ${rev.what_changed?.length ? `<div style="margin-top:8px;font-size:0.85rem;color:#facc15;">🔄 ${rev.what_changed.join('; ')}</div>` : ''}
        </div>`;
    }).join('');

    // ── Judge 裁决详情 ────────────────────────────────────────────
    document.getElementById('judge-content').innerHTML = `
        <div style="margin-bottom:16px;"><strong>裁决理由：</strong></div>
        <ul class="list-items">${(judge.judge_rulings||[]).map(r=>`<li>⚖️ ${r}</li>`).join('')}</ul>
        <div style="margin-top:16px;"><strong>建议产品形态：</strong>${judge.recommended_product_shape||'-'}</div>`;

    // ── 行动路线图 ────────────────────────────────────────────────
    const days = plan.next_7_days_plan || [];
    const doNot = plan.do_not_build_yet || [];
    const mvp = plan.mvp_features || [];
    document.getElementById('roadmap-content').innerHTML = `
        <div class="roadmap-lane">
            <h4>🚀 现在先做</h4>
            ${mvp.slice(0,2).map(f=>`<div class="roadmap-item">${f}</div>`).join('') || '<div class="roadmap-item" style="color:#64748b;">—</div>'}
        </div>
        <div class="roadmap-lane">
            <h4>📅 这周完成</h4>
            ${days.slice(0,3).map(f=>`<div class="roadmap-item">${f}</div>`).join('') || '<div class="roadmap-item" style="color:#64748b;">—</div>'}
        </div>
        <div class="roadmap-lane">
            <h4>🧪 先验证什么</h4>
            ${(judge.judge_rulings||[]).slice(0,2).map(f=>`<div class="roadmap-item">${f}</div>`).join('') || '<div class="roadmap-item" style="color:#64748b;">—</div>'}
        </div>
        <div class="roadmap-lane">
            <h4>🚫 暂时不做</h4>
            ${doNot.slice(0,3).map(f=>`<div class="roadmap-item">${f}</div>`).join('') || '<div class="roadmap-item" style="color:#64748b;">—</div>'}
        </div>`;

    // ── MVP ───────────────────────────────────────────────────────
    document.getElementById('mvp-content').innerHTML = `
        <ul class="list-items">${mvp.map(f=>`<li>✅ ${f}</li>`).join('')}</ul>
        ${doNot.length ? `<div style="margin-top:16px;margin-bottom:8px;"><strong>❌ 暂不做：</strong></div><ul class="list-items">${doNot.map(f=>`<li style="color:#94a3b8;">${f}</li>`).join('')}</ul>` : ''}`;

    // ── 7 天计划 ──────────────────────────────────────────────────
    document.getElementById('plan-content').innerHTML = days.map((t, i) =>
        `<div class="plan-day"><div class="day-num">Day ${i+1}</div><div>${t}</div></div>`
    ).join('') + (plan.demo_pitch ? `<div style="margin-top:16px;padding:16px;background:#0f172a;border-radius:8px;"><strong>Demo 话术：</strong>${plan.demo_pitch}</div>` : '');
}

function exportMarkdown() {
    const d = fullResult;
    const judge = d.judge_result || {};
    const plan = d.action_plan || {};
    const ci = d.clarified_idea || {};
    const opinions = d.first_opinions || [];
    const revisions = d.revisions || [];
    const risks = calculateRiskScores(d);
    const decision = judge.final_decision || '';
    let dcLabel = '全面验证';
    if (decision.includes('proceed_with_narrow')) dcLabel = 'Continue — 聚焦推进';
    else if (decision.includes('proceed_with_broad')) dcLabel = 'Continue — 全面推进';
    else if (decision.includes('pivot')) dcLabel = 'Pivot — 方向转型';
    else if (decision.includes('do_not')) dcLabel = 'Pause — 暂缓执行';

    const lines = [
        `# 产品评审报告`,
        ``,
        `## 🏆 最终裁决`,
        ``,
        `> **${dcLabel}**`,
        ``,
        `${judge.one_sentence_verdict || ''}`,
        ``,
        `置信度：${Math.round((judge.confidence || 0.7) * 100)}%`,
        ``,
        `---`,
        ``,
        `## 📊 风险雷达`,
        ``,
        `| 维度 | 风险分 (1-10) | 评级 |`,
        `|------|-------------|------|`,
        ...risks.map(r => `| ${r.label} | ${r.score.toFixed(1)} | ${r.score<=3.5?'🟢 低':r.score<=6.5?'🟡 中':'🔴 高'} |`),
        ``,
        `---`,
        ``,
        `## ⚡ 冲突矩阵`,
        ``,
        `### 共识点`,
        ...(judge.consensus_points||[]).map(c=>`- ✅ ${c}`),
        ``,
        `### 争议点`,
        ...(judge.major_disagreements||[]).map(c=>`- ⚡ ${c}`),
        ``,
        `---`,
        ``,
        `## 💡 Idea 梳理`,
        ``,
        `- **目标用户**：${ci.target_user||'-'}`,
        `- **核心问题**：${ci.problem_statement||'-'}`,
        `- **核心价值**：${ci.core_value||'-'}`,
        ``,
        `---`,
        ``,
        `## 🗺️ 行动路线图`,
        ``,
        `### 🚀 现在先做`,
        ...(plan.mvp_features||[]).slice(0,2).map(f=>`- ${f}`),
        ``,
        `### 📅 这周完成`,
        ...(plan.next_7_days_plan||[]).slice(0,3).map(f=>`- ${f}`),
        ``,
        `### 🧪 先验证什么`,
        ...(judge.judge_rulings||[]).slice(0,2).map(f=>`- ${f}`),
        ``,
        `### 🚫 暂时不做`,
        ...(plan.do_not_build_yet||[]).map(f=>`- ${f}`),
        ``,
        `---`,
        ``,
        `## 👥 评审官观点`,
        ``,
        ...opinions.map(op => {
            const rev = revisions.find(r=>r.agent_name===op.agent_name)||{};
            const stance = rev.revised_stance||op.overall_stance;
            return [
                `### ${agentNames[op.agent_name]||op.agent_name} — ${stanceLabel(stance)}`,
                ``,
                ...(op.top_strengths||[]).map(s=>`- ✅ ${s}`),
                ...(op.top_risks||[]).map(s=>`- ⚠️ ${s}`),
                ``,
            ];
        }).flat(),
        `---`,
        ``,
        `## ⚖️ Judge 裁决详情`,
        ``,
        ...(judge.judge_rulings||[]).map(r=>`- ${r}`),
        ``,
        `**建议产品形态**：${judge.recommended_product_shape||'-'}`,
        ``,
        `---`,
        ``,
        `## 📅 7 天行动计划`,
        ``,
        ...(plan.next_7_days_plan||[]).map((t,i)=>`**Day ${i+1}**：${t}`),
        plan.demo_pitch ? `\n**Demo 话术**：${plan.demo_pitch}` : '',
        ``,
        `---`,
        `*由 IdeaCouncil 生成 · ${new Date().toLocaleDateString('zh-CN')}*`,
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `idea-review-${Date.now()}.md`;
    a.click();
}

function exportPDF() {
    window.print();
}

function goBack() {
    currentIdea = '';
    currentGoal = '';
    currentConstraints = [];
    currentAnswers = {};
    currentCharMode = 'role';
    selectedChars = [];
    fullResult = {};
    showPage('page-input');
    document.getElementById('btn-start').disabled = false;
    document.getElementById('idea-input').value = '';
    document.querySelectorAll('.tag.selected').forEach(t => t.classList.remove('selected'));
    document.querySelectorAll('.step-item').forEach(item => item.classList.remove('active', 'done'));
    document.getElementById('clarify-questions-container').innerHTML = '';
    document.getElementById('clarify-summary-box').innerHTML = '';
    document.getElementById('btn-submit-clarify').disabled = false;
    document.getElementById('preview-plan-box').innerHTML = '';
    document.getElementById('corrections-input').value = '';
    document.getElementById('btn-start-review').disabled = false;
    setCharMode('role');
    document.querySelectorAll('.char-card').forEach(c => c.classList.remove('selected', 'disabled'));
    const cc = document.getElementById('char-count');
    if (cc) cc.innerHTML = '已选 <span>0</span> / 6 （最少选 2 位）';
}
