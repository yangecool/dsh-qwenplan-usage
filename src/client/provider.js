/**
 * Provider UI of dsh-qwenplan-usage.
 *
 * Adds the endpoint selector and model picker to the sidebar usage page's
 * settings tab, plus the composer model-selector styling. The picker lists
 * the route's full offer, supports per-model naming/version overrides, local
 * brand rules, discovery markers, Auto review checks, and the save that
 * writes `visibleModels`, `modelNames`, and per-model limits.
 */
import { createIcon } from './icons.js';
import QwenModelNames from '../../lib/shared/qwen-model-names.js';
import { TOKEN_PLAN_ENDPOINTS } from '../../lib/host/llm/endpoints.js';

const PACKAGE = 'dsh-qwenplan-usage';
/** Settings namespace this plugin exposes; also the provider-card slot key. */
const NS = 'qwenplan-usage';
const LOCALE = 'dsh-qwenplan-provider';
/** Provider route id. */
const ROUTE = 'qwenai-cloud-cn';

const DICT = {
  zh: {
    endpoint: '模型端点',
    'endpoint.official': '官方域名',
    'endpoint.officialSource': '千问 AI 平台',
    'endpoint.bailian': '北京',
    'endpoint.bailianSource': '阿里云百炼',
    'endpoint.split': '旧分流域名',
    'endpoint.splitSource': '旧版兼容',
    endpointCustom: '自定义端点',
    endpointCustomSource: '自定义',
    endpointHint: '切换端点不影响额度和设备授权，密钥仍由 DSH 管理。',
    endpointPinned: '当前端点由高级配置固定，无法在这里切换。',
    endpointFailed: '读取端点设置失败',
    endpointRetry: '重试',
    endpointSelect: '选择此端点',
    endpointTesting: '测速中…',
    endpointTest: '测速',
    endpointTestFail: '不可达：{{error}}',
    endpointSave: '保存端点',
    endpointLoading: '读取端点设置中…',
    'key.title': 'API 密钥',
    'key.description': '填写千问 Token Plan 的 sk-sp- 密钥；保存在 DSH 凭证库中，用于模型请求。',
    'key.label': 'Token Plan API Key',
    'key.placeholder': 'sk-sp-…',
    'key.configured': '已配置',
    'key.missing': '未配置',
    'key.loading': '读取中…',
    'key.save': '保存密钥',
    'key.saving': '保存中…',
    'key.saved': '密钥已保存',
    'key.failed': '保存密钥失败',
    'key.empty': '请输入 API 密钥',
    'key.unavailable': '当前宿主不支持凭证读写',
    'key.hint': '端点与模型选择请在侧边栏「千问 Token Plan → 设置」中修改。',
    unconfigured: '尚未配置供应商。请先保存一个模型端点。',
    title: '对话模型',
    count: '已选 {{picked}} / {{total}}',
    hint: '名称和版本号可单独编辑。',
    searchPlaceholder: '搜索名称、ID 或版本',
    onlySelected: '仅看已选',
    selectAll: '全选',
    selectAllMatched: '全选匹配项',
    clearAll: '清空',
    clearAllMatched: '清空匹配项',
    collapse: '收起',
    expand: '展开',
    refresh: '刷新列表',
    refreshBusy: '刷新中…',
    refreshDone: '已刷新 · {{count}} 个模型',
    refreshNew: '，新发现 {{count}} 个',
    refreshFailed: '刷新失败',
    testPicked: '检测已选',
    testingPrefix: '检测中',
    save: '保存模型',
    saving: '保存中…',
    saved: '已保存',
    savedModels: '已保存 {{count}} 个模型',
    savedEndpoint: '端点已保存',
    failed: '保存失败',
    loadFailed: '读取模型列表失败',
    loadingModels: '加载中…',
    loadFailedHint: '请确认插件宿主已重载，且模型端点可以访问。',
    empty: '端点没有返回可选的对话模型。',
    emptyFilter: '当前条件下没有匹配的模型。',
    emptyOnlySelected: '暂无已选模型，关闭「仅看已选」即可继续选择。',
    check: '检测',
    checking: '检测中…',
    'review.pending': '待检测',
    'review.loading': '检测中',
    'review.error': '检测失败',
    probeRetry: '重试',
    recheck: '重新检测',
    probeSummary: '检测完成 · {{ok}} 个支持，{{no}} 个未适配',
    probeSummaryFail: '，{{count}} 个失败，可重试',
    newFilter: '新发现 {{count}}',
    newLabel: '新',
    nameButton: '设置',
    editTitle: '编辑模型设置',
    nameDialogNew: '设置新模型',
    nameDialogEdit: '编辑模型设置',
    modelId: '模型 ID',
    displayName: '显示名称',
    displayNamePlaceholder: '填写对话中的名称',
    displayVersion: '版本号',
    displayVersionPlaceholder: '可选',
    recommendSame: '已按模型 ID 推荐',
    recommendPrefix: '推荐',
    recommendNone: '未识别命名格式，可手动填写',
    restore: '恢复推荐',
    duplicateWarning: '显示名和版本与其他模型相同，建议加上区分信息。',
    emptyNameWarning: '显示名留空时，对话选择器用原始 ID 标识此模型。',
    previewLabel: '对话框预览',
    reviewLabel: '自动审查',
    apply: '应用到列表',
    chooseModel: '勾选此模型',
    'limits.contextWindow': '上下文窗口',
    'limits.maxTokens': '最大输出 Token 数',
    'limits.default': '使用模型默认值',
    'limits.invalid': '请输入正整数，最大输出不能超过上下文窗口。',
    cancel: '取消',
    close: '关闭',
    applyNote: '已应用到列表，点击「保存模型」后生效。',
    pendingName: '待命名',
    changed: '{{count}} 项未保存',
    previewButton: '对话预览',
    savedTitle: '对话选择器',
    savedCopy: '已保存 {{count}} 个模型，点击下方名称查看切换效果。',
    savedNone: '还没有保存任何模型。',
    savedUnsaved: '未保存的改动不会出现在这里。',
    savedMissingName: '未命名',
    brandAll: '全部品牌',
    brandOther: '其他品牌',
    brandAdd: '新增品牌规则',
    brandAddTitle: '新增品牌规则',
    brandEditTitle: '编辑品牌规则',
    brandName: '品牌名称',
    brandNamePlaceholder: '如 Nova',
    brandPrefix: 'ID 前缀',
    brandPrefixPlaceholder: '如 nova',
    brandSeparator: '名称分隔符',
    brandDash: '连字符',
    brandSpace: '空格',
    brandTrial: '试填模型 ID（仅预览）',
    brandTrialPlaceholder: 'nova-5.6-flash-1214',
    brandTrialResult: '推荐效果',
    brandNoteTitle: '仅新增本地命名规则，不会添加模型。',
    brandNoteBody: '模型仍从端点刷新获取。已手动修改的字段保持不变。',
    brandRequired: '请填写品牌名称和 ID 前缀。',
    brandPrefixConflict: '此前缀已被使用，请换一个前缀。',
    brandPrefixInvalid: '请填写字母、数字、连字符或下划线组成的前缀。',
    brandTrialHint: '可输入任意模型 ID 测试推荐，试填不会写入列表。',
    brandMatchCount: '匹配现有模型 {{count}} 个。',
    brandTrialNoMatch: '试填的 ID 未匹配此前缀。',
    brandTrialLater: '后续刷新发现匹配模型时生效。',
    brandTrialManual: '仅更新未手动修改的字段。',
    brandTrialUnparsed: '未识别格式，推荐留空。',
    brandSave: '保存本地规则',
    brandSaving: '保存中…',
    brandRemove: '移除规则',
    brandRemoveConfirm: '移除这条本地规则？保留模型、勾选状态和手动名称。未修改的字段会重新推荐。',
    brandSaved: '本地命名规则已保存，端点模型数量不变。',
    brandRemoved: '已移除本地命名规则。',
  },
  en: {
    endpoint: 'Model endpoint',
    'endpoint.official': 'Official domain',
    'endpoint.officialSource': 'Qwen AI Platform',
    'endpoint.bailian': 'Beijing',
    'endpoint.bailianSource': 'Alibaba Cloud Bailian',
    'endpoint.split': 'Legacy split domain',
    'endpoint.splitSource': 'Legacy compatibility',
    endpointCustom: 'Custom endpoint',
    endpointCustomSource: 'Custom',
    endpointHint: 'Switching endpoints does not affect quota or device authorization; DSH manages the key.',
    endpointPinned: 'This profile pins its endpoint with advanced configuration; it cannot be changed here.',
    endpointFailed: 'Could not read endpoint settings',
    endpointRetry: 'Retry',
    endpointSelect: 'Select endpoint',
    endpointTesting: 'Testing…',
    endpointTest: 'Test latency',
    endpointTestFail: 'Unreachable: {{error}}',
    endpointSave: 'Save endpoint',
    endpointLoading: 'Reading endpoint settings…',
    'key.title': 'API key',
    'key.description': 'Enter the Qwen Token Plan sk-sp- key; it is stored in the DSH credential store for model requests.',
    'key.label': 'Token Plan API key',
    'key.placeholder': 'sk-sp-…',
    'key.configured': 'Configured',
    'key.missing': 'Not configured',
    'key.loading': 'Reading…',
    'key.save': 'Save key',
    'key.saving': 'Saving…',
    'key.saved': 'Key saved',
    'key.failed': 'Could not save key',
    'key.empty': 'Enter an API key',
    'key.unavailable': 'Credentials are unavailable on this host',
    'key.hint': 'Endpoint and model selection live in the sidebar under Qwen Token Plan → Settings.',
    unconfigured: 'The provider is not configured. Save a model endpoint first.',
    title: 'Chat models',
    count: 'Selected {{picked}} / {{total}}',
    hint: 'Names and versions can be edited separately.',
    searchPlaceholder: 'Search name, ID, or version',
    onlySelected: 'Selected only',
    selectAll: 'Select all',
    selectAllMatched: 'Select matching',
    clearAll: 'Clear',
    clearAllMatched: 'Clear matching',
    collapse: 'Collapse',
    expand: 'Expand',
    refresh: 'Refresh list',
    refreshBusy: 'Refreshing…',
    refreshDone: 'Refreshed · {{count}} models',
    refreshNew: ', {{count}} new',
    refreshFailed: 'Refresh failed',
    testPicked: 'Check picked',
    testingPrefix: 'Checking',
    save: 'Save models',
    saving: 'Saving…',
    saved: 'Saved',
    savedModels: 'Saved {{count}} models',
    savedEndpoint: 'Endpoint saved',
    failed: 'Save failed',
    loadFailed: 'Could not load the model list',
    loadingModels: 'Loading…',
    loadFailedHint: 'Check that the plugin host was reloaded and the model endpoint is reachable.',
    empty: 'This endpoint returned no chat models.',
    emptyFilter: 'No models match the current filters.',
    emptyOnlySelected: 'No models are selected. Turn off “Selected only” to keep choosing.',
    check: 'Check',
    checking: 'Checking…',
    'review.pending': 'Not checked',
    'review.loading': 'Checking',
    'review.error': 'Check failed',
    probeRetry: 'Retry',
    recheck: 'Check again',
    probeSummary: 'Check finished · {{ok}} ready, {{no}} unverified',
    probeSummaryFail: ', {{count}} failed and can be retried',
    newFilter: 'New {{count}}',
    newLabel: 'New',
    nameButton: 'Edit',
    editTitle: 'Edit model settings',
    nameDialogNew: 'Set up new model',
    nameDialogEdit: 'Edit model settings',
    modelId: 'Model ID',
    displayName: 'Display name',
    displayNamePlaceholder: 'Name in chat',
    displayVersion: 'Version',
    displayVersionPlaceholder: 'Optional',
    recommendSame: 'Recommended from the model ID',
    recommendPrefix: 'Recommend',
    recommendNone: 'Unrecognized ID format; fill it in manually',
    restore: 'Restore',
    duplicateWarning: 'This name and version match another model; add something to tell them apart.',
    emptyNameWarning: 'With an empty display name, the chat selector shows the raw ID.',
    previewLabel: 'Chat bubble preview',
    reviewLabel: 'Auto review',
    apply: 'Apply to list',
    chooseModel: 'Select this model',
    'limits.contextWindow': 'Context window',
    'limits.maxTokens': 'Max output tokens',
    'limits.default': 'Use model default',
    'limits.invalid': 'Use positive integers. Output cannot exceed the context window.',
    cancel: 'Cancel',
    close: 'Close',
    applyNote: 'Applied to the list. Press Save models to keep it.',
    pendingName: 'Unnamed',
    changed: '{{count}} unsaved',
    previewButton: 'Chat preview',
    savedTitle: 'Chat selector',
    savedCopy: '{{count}} models saved. Click a name below to preview it.',
    savedNone: 'No models are saved yet.',
    savedUnsaved: 'Unsaved changes do not appear here.',
    savedMissingName: 'Unnamed',
    brandAll: 'All brands',
    brandOther: 'Other brands',
    brandAdd: 'Add brand rule',
    brandAddTitle: 'Add brand rule',
    brandEditTitle: 'Edit brand rule',
    brandName: 'Brand name',
    brandNamePlaceholder: 'e.g. Nova',
    brandPrefix: 'ID prefix',
    brandPrefixPlaceholder: 'e.g. nova',
    brandSeparator: 'Name separator',
    brandDash: 'Hyphen',
    brandSpace: 'Space',
    brandTrial: 'Trial model ID (preview only)',
    brandTrialPlaceholder: 'nova-5.6-flash-1214',
    brandTrialResult: 'Recommendation',
    brandNoteTitle: 'Adds a local naming rule only; no model is added.',
    brandNoteBody: 'Models still come from the endpoint refresh. Manually edited fields stay unchanged.',
    brandRequired: 'Enter a brand name and an ID prefix.',
    brandPrefixConflict: 'That prefix is already in use; choose another one.',
    brandPrefixInvalid: 'Use letters, digits, hyphens, or underscores for the prefix.',
    brandTrialHint: 'Enter any model ID to preview the recommendation; the trial is not written to the list.',
    brandMatchCount: 'Matches {{count}} existing models.',
    brandTrialNoMatch: 'The trial ID does not match this prefix.',
    brandTrialLater: 'Takes effect when a later refresh discovers matching models.',
    brandTrialManual: 'Only fields that were not edited manually are updated.',
    brandTrialUnparsed: 'Unrecognized format; the recommendation stays empty.',
    brandSave: 'Save local rule',
    brandSaving: 'Saving…',
    brandRemove: 'Remove rule',
    brandRemoveConfirm: 'Remove this local rule? Models, selections, and manual names are kept. Unedited fields return to the recommendation.',
    brandSaved: 'Local naming rule saved; the endpoint model count is unchanged.',
    brandRemoved: 'Local naming rule removed.',
  },
};

/**
 * Accent tint for the composer model selector when a QwenPlan model is active.
 * Derived from the Plan palette at low mix ratios so the chip fits the neutral
 * surfaces; the badge keeps its own readable pill on the tinted background.
 */
const SELECTOR_CSS = `
/* QwenPlan capsule: usage ring + version tag + model + effort share one
   Plan palette surface. Hover changes only outline/text/chevron colors. */
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) {
  --qwen-plan-capsule-bg: #eeeeff;
  --qwen-plan-capsule-border: #d5d5ff;
  --qwen-plan-capsule-border-hover: #9b9eef;
  --qwen-plan-capsule-border-active: #8e8bda;
  --qwen-plan-badge-bg: #ffffff;
  --qwen-plan-badge-fg: #4843d3;
  --qwen-plan-text: #393e58;
  --qwen-plan-text-hover: #191c32;
  --qwen-plan-muted: #697089;
  --qwen-plan-muted-hover: #5b6179;
  --qwen-plan-chevron: #697089;
  --qwen-plan-chevron-hover: #4843d3;
  box-sizing: border-box;
  height: 30px;
  min-width: 0;
  max-width: 100%;
  padding: 0 10px 0 6px;
  gap: 3px;
  border-radius: 999px;
  background: var(--qwen-plan-capsule-bg);
  box-shadow: inset 0 0 0 1px var(--qwen-plan-capsule-border);
  transition: box-shadow 150ms ease-out;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]):hover {
  --qwen-plan-capsule-border: var(--qwen-plan-capsule-border-hover);
  --qwen-plan-text: var(--qwen-plan-text-hover);
  --qwen-plan-muted: var(--qwen-plan-muted-hover);
  --qwen-plan-chevron: var(--qwen-plan-chevron-hover);
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]):has(> [data-slot="conversation.input.model"] button[aria-haspopup="menu"]:active:not(:disabled)) {
  --qwen-plan-capsule-border: var(--qwen-plan-capsule-border-active);
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] {
  display: flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  height: 30px;
  min-width: 0;
  max-width: min(360px, 100%);
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--qwen-plan-text);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  transition: color 150ms ease-out;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"]:hover:not(:disabled),
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"]:active:not(:disabled),
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"][aria-expanded="true"] {
  background: transparent;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] > span:first-of-type {
  /* The trailing group may wrap as a unit. Keep the label until the
     Qwen capsule itself has too little room, not merely because the
     leading tools cannot fit beside it. */
  display: var(--qwen-plan-name-display, block);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.2;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] > span:first-of-type > [data-provider-id="qwenai-cloud-cn"] {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--qwen-plan-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 150ms ease-out;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) [data-provider-id="qwenai-cloud-cn"] > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) [data-provider-id="qwenai-cloud-cn"] span:not([data-tone]) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) [data-provider-id="qwenai-cloud-cn"] [data-tone] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  flex: none;
  width: 37px;
  height: 18px;
  padding: 0;
  border-radius: 999px;
  background: var(--qwen-plan-badge-bg);
  color: var(--qwen-plan-badge-fg);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] > span + span {
  /* Keep the native compact visibility and make effort shrink before name. */
  flex-shrink: 1000;
  margin-left: 0;
  color: var(--qwen-plan-muted);
  font-size: 10.5px;
  font-weight: 450;
  line-height: 1.2;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 150ms ease-out;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] > svg:last-child {
  color: var(--qwen-plan-chevron);
}
body[data-ds-dark-theme] [data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) {
  --qwen-plan-capsule-bg: #2b2c56;
  --qwen-plan-capsule-border: #464778;
  --qwen-plan-capsule-border-hover: #8e8bda;
  --qwen-plan-capsule-border-active: #a8a3ff;
  --qwen-plan-badge-bg: #42437e;
  --qwen-plan-badge-fg: #bbb7ff;
  --qwen-plan-text: #d0d2e6;
  --qwen-plan-text-hover: #f1f2ff;
  --qwen-plan-muted: #a6abc4;
  --qwen-plan-muted-hover: #c3c7dd;
  --qwen-plan-chevron: #a6abc4;
  --qwen-plan-chevron-hover: #bbb7ff;
}
`;

const RESPONSIVE_CSS = `
/* Bound Qwen's trailing group to the actual flex row. The native send/stop
   remains its own flex item, so only the capsule's model seat shrinks. */
[data-composer-card] div:has(> div > [data-slot="conversation.input.right"]):has(> div > [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) {
  max-inline-size: 100%;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) {
  flex: 0 1 auto;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] > :has(button[aria-haspopup="menu"]) {
  flex: 0 1 auto;
  min-inline-size: 0;
}
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.right"] .qpu-ring-root {
  flex: none;
}
/* DSH's compact Models glyph (triggerIcon) replaces the text in compact rows;
   the Qwen capsule keeps its model name instead, so never show the glyph. */
[data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] > svg:first-child {
  display: none;
}
/* This is measured against the actual inline size of DSH's composer row,
   including the effects of split panes and browser zoom. */
@container (max-width: 23rem) {
  [data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] > span + span {
    display: none;
  }
}
@container (max-width: 13rem) {
  [data-composer-card] div:has(> div > [data-slot="conversation.input.right"]):has(> div > [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) {
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  [data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) {
    --qwen-plan-name-display: none;
  }
}
@media (max-width: 560px), (pointer: coarse) {
  [data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) {
    height: auto;
    min-height: 44px;
    padding-inline: 3px 6px;
  }
  [data-composer-card] div:has(> [data-slot="conversation.input.right"]):has(> [data-slot="conversation.input.model"] [data-provider-id="qwenai-cloud-cn"]) > [data-slot="conversation.input.model"] button[aria-haspopup="menu"] {
    min-height: 44px;
    min-width: 44px;
    justify-content: center;
  }
  [data-composer-card] [data-provider-id="qwenai-cloud-cn"] [data-tone] {
    width: auto;
    padding-inline: 4px;
  }
}
`;

const STYLE_ID = `${PACKAGE}-selector-accent`;

/** Insert the selector accent stylesheet once; returns its disposer. */
function insertStyles() {
  document.getElementById(STYLE_ID)?.remove();
  const tag = document.createElement('style');
  tag.id = STYLE_ID;
  tag.dataset.plugin = PACKAGE;
  tag.textContent = SELECTOR_CSS + RESPONSIVE_CSS;
  document.head.appendChild(tag);
  return () => {
    tag.remove();
  };
}

/** Badge values the Host publishes, so a check updates the row immediately. */
const OK_BADGE = { text: { en: 'auto-review ready', zh: '可自动审查' }, tone: 'success' };
const WARN_BADGE = { text: { en: 'auto-review unverified', zh: '未适配自动审查' }, tone: 'warning' };

let React;
let Icon;
let ctxRef;
let translate = (key) => key;

const KNOWN_PREFIX = 'qwenplan-usage:models:';
const knownCache = new Map();

/** Read the acknowledged model-id snapshot for one account/plan/endpoint scope. */
function readKnown(scope) {
  if (knownCache.has(scope)) return new Set(knownCache.get(scope));
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(KNOWN_PREFIX + scope);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const ids = parsed.filter((id) => typeof id === 'string');
          knownCache.set(scope, ids);
          return new Set(ids);
        }
      }
    }
  } catch {
    // Browser storage may be unavailable; the in-memory cache still works.
  }
  return null;
}

/** Persist the acknowledged model-id snapshot for one scope. */
function writeKnown(scope, ids) {
  const list = [...ids];
  knownCache.set(scope, list);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KNOWN_PREFIX + scope, JSON.stringify(list));
  } catch {
    // Ignore storage failures; the session cache remains authoritative.
  }
}

/** Fill {{name}} placeholders in a dictionary string. */
function fill(template, params) {
  return String(template).replace(/\{\{(\w+)\}\}/g, (_, key) => (params && params[key] !== undefined ? String(params[key]) : ''));
}

/** Resolve a model badge's text for either a literal or a locale map. */
function badgeText(badge) {
  const text = badge?.text;
  if (typeof text === 'string') return text;
  const language = typeof navigator === 'object' && navigator.language?.startsWith('zh') ? 'zh' : 'en';
  return text?.[language] ?? text?.en ?? '';
}

/** Fetch one same-origin JSON payload and surface its error text. */
async function requestJson(path, init) {
  const response = await fetch(path, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body?.error?.message ?? body?.message ?? (typeof body?.error === 'string' ? body.error : undefined);
    throw new Error(detail !== undefined && detail !== '' ? detail : `HTTP ${response.status}`);
  }
  if (body === null) throw new Error(`HTTP ${response.status}`);
  return body;
}

/** Read JSON from one same-origin route. */
function getJson(path) {
  return requestJson(path, { credentials: 'same-origin', headers: { accept: 'application/json' }, cache: 'no-store' });
}

/** Post JSON to one same-origin route. */
function postJson(path, body) {
  return requestJson(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Whether the endpoint draft differs from the saved configuration. */
export function canSaveEndpoint(remote, draft) {
  if (remote === null || remote === undefined) return false;
  if (remote.endpointManaged === false) return false;
  if (typeof draft !== 'string' || draft === '') return false;
  return remote.configured !== true || remote.endpoint !== draft;
}

/** Read the provider's revision for this namespace, if the view offers one. */
async function readRevision() {
  try {
    const described = await ctxRef.remote.settings.describe();
    const view = described?.ok ? described.value : undefined;
    const namespace = view?.namespaces?.find((entry) => entry.ns === NS);
    return typeof namespace?.revision === 'number' ? namespace.revision : undefined;
  } catch {
    return undefined;
  }
}

async function mutateSettings(operations, revision) {
  const result = await ctxRef.remote.settings.mutate(NS, operations, revision);
  if (result?.ok === false) throw new Error(result.error?.message ?? result.error?.code ?? translate('failed'));
}

/** Subscribe to settings document updates; the callback reads the latest closure. */
function useSettingsSync(handler) {
  const latest = React.useRef(handler);
  latest.current = handler;
  React.useEffect(() => {
    const remote = ctxRef && ctxRef.remote;
    if (remote === null || remote === undefined || typeof remote.$on !== 'function') return undefined;
    let dispose;
    try {
      dispose = remote.$on('settings/document-updated', () => latest.current());
    } catch {
      return undefined;
    }
    return typeof dispose === 'function' ? dispose : undefined;
  }, []);
}

const ENDPOINT_KEYS = {
  official: ['endpoint.official', 'endpoint.officialSource'],
  'bailian-cn': ['endpoint.bailian', 'endpoint.bailianSource'],
  split: ['endpoint.split', 'endpoint.splitSource'],
};

function endpointTitle(option) {
  if (option.custom === true) return option.name || translate('endpointCustom');
  const keys = ENDPOINT_KEYS[option.id];
  return keys === undefined ? option.id : translate(keys[0]);
}

function endpointSource(option) {
  if (option.custom === true) return translate('endpointCustomSource');
  const keys = ENDPOINT_KEYS[option.id];
  return keys === undefined ? '' : translate(keys[1]);
}

/** Render a URL with line-break opportunities after dots and before slashes. */
function BreakableURL({ url }) {
  const pieces = String(url ?? '').split(/(?<=\.)|(?<=[a-z0-9])(?=\/)/i);
  const out = [];
  pieces.forEach((piece, index) => {
    if (index > 0) out.push(React.createElement('wbr', { key: `w${index}` }));
    out.push(piece);
  });
  return React.createElement(React.Fragment, null, ...out);
}

/** One endpoint row with a radio, aligned address, and latency test. */
function EndpointRow({ option, active, locked, busy, test, onSelect, onTest }) {
  const title = endpointTitle(option);
  const source = endpointSource(option);
  const status = test?.status;
  const resultText = status === 'ok'
    ? `${test.latencyMs} ms`
    : status === 'fail'
      ? translate('endpointTestFail').replace('{{error}}', () => String(test.error ?? ''))
      : status === 'running'
        ? translate('endpointTesting')
        : '';
  return React.createElement('div', {
    className: `qpu-option${active ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`,
  },
  React.createElement('label', { className: 'qpu-option-main' },
    React.createElement('span', { className: 'qpu-check' },
      React.createElement('input', {
        type: 'radio',
        name: 'qpu-endpoint',
        checked: active,
        disabled: locked || busy === true,
        'aria-label': `${translate('endpointSelect')} ${title}`,
        onChange: () => onSelect(option.id),
      }),
      React.createElement('span', { className: 'qpu-check-mark qpu-check-dot', 'aria-hidden': 'true' })),
    React.createElement('span', { className: 'qpu-endpoint-name' },
      title,
      React.createElement('span', { className: 'qpu-endpoint-source' }, source)),
    React.createElement('code', { className: 'qpu-endpoint-address' },
      React.createElement(BreakableURL, { url: option.baseURL }))),
  React.createElement('div', { className: 'qpu-option-side' },
    resultText === ''
      ? null
      : React.createElement('span', {
        className: `qpu-latency${status === 'ok' ? ' is-ok' : status === 'fail' ? ' is-fail' : ''}`,
        role: 'status',
      }, resultText),
    React.createElement('button', {
      type: 'button',
      className: 'qpu-test',
      title: status === 'running' ? translate('endpointTesting') : translate('endpointTest'),
      'aria-label': `${translate('endpointTest')} ${title}`,
      disabled: busy || status === 'running',
      onClick: () => onTest(option),
    },
    status === 'running'
      ? React.createElement('span', { className: 'qpu-picker-spinner', 'aria-hidden': 'true' })
      : React.createElement(Icon, { name: 'flash' }),
    React.createElement('span', null, translate('endpointTest')))));
}

/** Normalize the per-model override object received from the host. */
function sanitizeOverrides(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  if (typeof value.displayName === 'string') out.displayName = value.displayName;
  if (typeof value.displayVersion === 'string') out.displayVersion = value.displayVersion;
  return out;
}

/** Normalize the local brand rules received from the host. */
function sanitizeBrandRules(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((rule) => rule && typeof rule.prefix === 'string' && typeof rule.label === 'string')
    .map((rule) => ({ prefix: rule.prefix, label: rule.label, style: rule.style === 'space' ? 'space' : 'dash' }));
}

export function parseLimits(draft) {
  const limits = {};
  for (const key of ['contextWindow', 'maxTokens']) {
    if (draft[key] == null || draft[key] === '') continue;
    const n = Number(draft[key]);
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError(key);
    limits[key] = n;
  }
  if (limits.maxTokens > limits.contextWindow) throw new RangeError('maxTokens');
  return limits;
}

function sameLimits(a, b) {
  return a?.contextWindow === b?.contextWindow && a?.maxTokens === b?.maxTokens;
}

function draftChanged(a, b) {
  return a.picked !== b.picked
    || a.overrides?.displayName !== b.overrides?.displayName
    || a.overrides?.displayVersion !== b.overrides?.displayVersion
    || !sameLimits(a.limits, b.limits);
}

function brandPrefixOf(id, brandRules) {
  return QwenModelNames.brandFor(id, brandRules)?.prefix || '*';
}

/** Chat-bubble preview used by the naming and saved dialogs. */
function ChatChip({ name, version, id, remainingPercent, effort }) {
  const remaining = typeof remainingPercent === 'number' && Number.isFinite(remainingPercent)
    ? Math.max(0, Math.min(100, remainingPercent))
    : null;
  const label = remaining === null ? '—' : String(Math.round(remaining));
  const ring = 'M21 1H31A10 10 0 0 1 31 21H11A10 10 0 0 1 11 1H21Z';
  return React.createElement('div', {
    className: 'qpu-chat-chip',
    title: [name, version, id].filter(Boolean).join(' · '),
  },
  React.createElement('span', { className: 'qpu-chat-meter' },
    React.createElement('svg', { viewBox: '0 0 42 22', 'aria-hidden': 'true' },
      React.createElement('path', { d: ring, stroke: 'var(--qpu-chosen-edge)', fill: 'none' }),
      remaining === null
        ? null
        : React.createElement('path', {
          d: ring,
          stroke: 'var(--qpu-meter)',
          fill: 'none',
          pathLength: 100,
          strokeDasharray: `${remaining.toFixed(2)} ${(100 - remaining).toFixed(2)}`,
        })),
    label),
  version === '' ? null : React.createElement('span', { className: 'qpu-chat-ver' }, version),
  React.createElement('span', { className: 'qpu-chat-name' }, name === '' ? id : name),
  effort ? React.createElement('span', { className: 'qpu-chat-effort' }, effort.charAt(0).toUpperCase() + effort.slice(1)) : null,
  React.createElement(Icon, { name: 'down' }));
}

/** Review status shared by the model row and the naming dialog. */
function reviewFor(model, endpointId, results, inEditor, busy) {
  const entry = results[`${endpointId ?? ''}/${model.id}`];
  if (entry !== undefined) {
    if (entry.status === 'loading') {
      return {
        type: 'loading',
        text: translate('review.loading'),
        detail: undefined,
        action: translate('review.loading'),
        disabled: true,
      };
    }
    if (entry.status === 'error') {
      return {
        type: 'error',
        text: translate('review.error'),
        detail: entry.detail,
        action: translate('probeRetry'),
        disabled: busy === 'test',
      };
    }
    const ok = entry.status === 'ok';
    return {
      type: ok ? 'ok' : 'no',
      text: badgeText(ok ? OK_BADGE : WARN_BADGE),
      detail: entry.detail,
      action: inEditor ? translate('recheck') : translate('check'),
      disabled: busy === 'test',
    };
  }
  if (model.reviewBadge === undefined) {
    return {
      type: 'pending',
      text: translate('review.pending'),
      detail: undefined,
      action: translate('check'),
      disabled: busy === 'test',
    };
  }
  const ok = model.reviewBadge.tone === 'success';
  return {
    type: ok ? 'ok' : 'no',
    text: badgeText(model.reviewBadge),
    detail: undefined,
    action: inEditor ? translate('recheck') : translate('check'),
    disabled: busy === 'test',
  };
}

function reviewClass(type) {
  return type === 'ok' ? ' is-ok'
    : type === 'loading' ? ' is-loading'
      : type === 'error' ? ' is-error'
        : '';
}

/** Native dialog wrapper with Escape handling and focus restoration. */
function useDialog(ref, initialFocusRef, onClose) {
  React.useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;
    try {
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else if (!dialog.open) {
        dialog.setAttribute('open', '');
      }
    } catch {
      if (!dialog.open) dialog.setAttribute('open', '');
    }
    if (initialFocusRef?.current) initialFocusRef.current.focus();
    return () => {
      try {
        if (dialog.open) dialog.close();
      } catch {
        dialog.removeAttribute('open');
      }
    };
  }, []);
  const onCancel = (event) => {
    event.preventDefault();
    onClose();
  };
  return onCancel;
}

/** Per-model settings, preview, and review check. */
function ModelDialog(props) {
  const { model, draft, brandRules, isNew, resolvedNames, review } = props;
  const dialogRef = React.useRef(null);
  const nameRef = React.useRef(null);
  const initial = QwenModelNames.resolve(model.id, draft.overrides, brandRules);
  const [name, setName] = React.useState(initial.name);
  const [version, setVersion] = React.useState(initial.version);
  const [picked, setPicked] = React.useState(draft.picked);
  const [limits, setLimits] = React.useState(draft.limits ?? {});
  const [invalid, setInvalid] = React.useState(false);
  const onCancel = useDialog(dialogRef, nameRef, props.onClose);
  const recommendation = QwenModelNames.suggest(model.id, brandRules);
  const same = name.trim() === recommendation.name && version.trim() === recommendation.version;
  const hint = recommendation.name === ''
    ? translate('recommendNone')
    : same
      ? translate('recommendSame')
      : `${translate('recommendPrefix')}  ${[recommendation.name, recommendation.version].filter(Boolean).join('  ·  ')}`;
  const duplicate = name.trim() !== '' && Object.entries(resolvedNames).some(([id, value]) => (
    id !== model.id && value.name === name.trim() && value.version === version.trim()
  ));
  const warning = duplicate
    ? translate('duplicateWarning')
    : name.trim() === ''
      ? translate('emptyNameWarning')
      : '';
  const submit = (event) => {
    event.preventDefault();
    let parsed;
    try {
      parsed = parseLimits(limits);
    } catch {
      setInvalid(true);
      return;
    }
    props.onApply({
      picked,
      limits: parsed,
      overrides: QwenModelNames.diff(model.id, name, version, brandRules),
    });
  };
  return React.createElement('dialog', {
    ref: dialogRef,
    className: 'qpu-confirm qpu-model-dialog',
    'aria-labelledby': 'qpu-name-title',
    onCancel,
  },
  React.createElement('form', { onSubmit: submit, autoComplete: 'off' },
    React.createElement('div', { className: 'qpu-row qpu-dialog-title' },
      React.createElement('h2', { id: 'qpu-name-title' }, translate(isNew ? 'nameDialogNew' : 'nameDialogEdit')),
      React.createElement('button', {
        type: 'button', className: 'qpu-x', 'aria-label': translate('close'), onClick: props.onClose,
      }, React.createElement(Icon, { name: 'close-x' }))),
    React.createElement('div', { className: 'qpu-origin' },
      translate('modelId'),
      React.createElement('code', null, model.id)),
    React.createElement('div', { className: 'qpu-name-fields' },
      React.createElement('label', { className: 'qpu-field' },
        translate('displayName'),
        React.createElement('input', {
          ref: nameRef,
          type: 'text',
          value: name,
          placeholder: translate('displayNamePlaceholder'),
          spellCheck: false,
          onChange: (event) => setName(event.target.value),
        })),
      React.createElement('label', { className: 'qpu-field' },
        translate('displayVersion'),
        React.createElement('input', {
          type: 'text',
          value: version,
          placeholder: translate('displayVersionPlaceholder'),
          spellCheck: false,
          onChange: (event) => setVersion(event.target.value),
        }))),
    React.createElement('div', { className: 'qpu-row qpu-rule-hint' },
      React.createElement('span', null,
        React.createElement(Icon, { name: 'spark', className: 'qpu-icon-small' }),
        React.createElement('span', null, hint)),
      React.createElement('button', {
        type: 'button',
        className: 'qpu-restore',
        disabled: same || recommendation.name === '',
        onClick: () => {
          setName(recommendation.name);
          setVersion(recommendation.version);
        },
      }, translate('restore'))),
    warning === ''
      ? null
      : React.createElement('div', { className: 'qpu-alias-warning', role: 'status' }, warning),
    React.createElement('div', { className: 'qpu-capacities' },
      ['contextWindow', 'maxTokens'].map((key) =>
        React.createElement('label', { key, className: 'qpu-field' },
          translate('limits.' + key),
          React.createElement('input', {
            type: 'number', inputMode: 'numeric', min: 1, step: 1,
            placeholder: translate('limits.default'),
            value: limits[key] ?? '',
            onChange: (event) => {
              setLimits({ ...limits, [key]: event.target.value });
              setInvalid(false);
            },
          })))),
    invalid && React.createElement('div', { className: 'qpu-alias-warning', role: 'alert' }, translate('limits.invalid')),
    React.createElement('div', { className: 'qpu-sample' },
      React.createElement('span', null, translate('previewLabel')),
      React.createElement('div', { className: 'qpu-live-chip' },
        React.createElement(ChatChip, {
          name: name.trim(),
          version: version.trim(),
          id: model.id,
          remainingPercent: props.remainingPercent,
          effort: model.defaultEffort,
        }))),
    React.createElement('div', { className: 'qpu-review-line' },
      React.createElement('span', { className: 'qpu-check-title' }, translate('reviewLabel')),
      React.createElement('span', {
        className: 'qpu-review' + reviewClass(review.type),
        role: 'status',
        title: review.detail,
      }, review.text),
      React.createElement('button', {
        type: 'button',
        className: 'qpu-action',
        disabled: review.disabled,
        onClick: props.onProbe,
      }, review.action)),
    React.createElement('div', { className: 'qpu-edit-footer' },
      React.createElement('label', { className: 'qpu-add-choice' },
        React.createElement('span', { className: 'qpu-check' },
          React.createElement('input', {
            type: 'checkbox',
            checked: picked,
            onChange: (event) => setPicked(event.target.checked),
          }),
          React.createElement('span', { className: 'qpu-check-mark', 'aria-hidden': 'true' },
            React.createElement(Icon, { name: 'tick' }))),
        translate('chooseModel')),
      React.createElement('div', { className: 'qpu-actions' },
        React.createElement('button', {
          type: 'button', className: 'qpu-action', onClick: props.onClose,
        }, translate('cancel')),
        React.createElement('button', {
          type: 'submit', className: 'qpu-action qpu-primary',
        }, translate('apply'))))));
}

/** Brand rule dialog: local naming rules only, never adds or requests models. */
function BrandRuleDialog(props) {
  const { rule, brandRules, models } = props;
  const dialogRef = React.useRef(null);
  const labelRef = React.useRef(null);
  const [label, setLabel] = React.useState(rule?.label ?? '');
  const [prefix, setPrefix] = React.useState(rule?.prefix ?? '');
  const [style, setStyle] = React.useState(rule?.style === 'space' ? 'space' : 'dash');
  const [trial, setTrial] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const onCancel = useDialog(dialogRef, labelRef, () => { if (!busy) props.onClose(); });
  const draft = {
    prefix: prefix.trim().toLowerCase().replace(/[-_]+$/u, ''),
    label: label.trim(),
    style: style === 'space' ? 'space' : 'dash',
  };
  const others = brandRules.filter((entry) => entry.prefix !== rule?.prefix);
  const conflict = [...QwenModelNames.defaults, ...others].some((entry) => entry.prefix === draft.prefix) || draft.prefix === 'auto';
  const badPrefix = draft.prefix !== '' && !/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(draft.prefix);
  const validation = conflict
    ? translate('brandPrefixConflict')
    : badPrefix
      ? translate('brandPrefixInvalid')
      : draft.prefix === '' || draft.label === ''
        ? translate('brandRequired')
        : '';
  const usable = validation === '' && draft.prefix !== '' && draft.label !== '';
  const rules = usable ? [...others, draft] : brandRules;
  const sample = draft.prefix || 'nova';
  const current = models.find((model) => model.id.toLowerCase().startsWith(`${sample}-`));
  const placeholder = current?.id ?? `${sample}-5.6-flash-1214`;
  const tid = trial.trim() || (usable ? placeholder : '');
  const preview = QwenModelNames.suggest(tid, rules);
  const hit = QwenModelNames.brandFor(tid, rules)?.prefix === draft.prefix;
  const count = usable ? models.filter((model) => QwenModelNames.brandFor(model.id, rules)?.prefix === draft.prefix).length : 0;
  const note = error !== ''
    ? error
    : validation !== ''
      ? validation
      : !usable
        ? translate('brandTrialHint')
        : fill(translate('brandMatchCount'), { count })
          + (!hit ? translate('brandTrialNoMatch') : count === 0 ? translate('brandTrialLater') : translate('brandTrialManual'));
  const submit = async (event) => {
    event.preventDefault();
    if (!usable || busy) return;
    setBusy(true);
    setError('');
    const ok = await props.onSave(draft);
    if (!ok) {
      if (props.alive !== false) {
        setBusy(false);
        setError(translate('failed'));
      }
      return;
    }
    if (props.alive !== false) {
      setBusy(false);
      props.onClose();
    }
  };
  const remove = async () => {
    if (!rule || busy) return;
    let confirmed = true;
    try {
      if (typeof window.confirm === 'function') confirmed = window.confirm(translate('brandRemoveConfirm'));
    } catch {
      confirmed = true;
    }
    if (!confirmed) return;
    setBusy(true);
    setError('');
    const ok = await props.onDelete(rule);
    if (props.alive === false) return;
    setBusy(false);
    if (ok) props.onClose();
    else setError(translate('failed'));
  };
  return React.createElement('dialog', {
    ref: dialogRef,
    className: 'qpu-confirm qpu-model-dialog',
    'aria-labelledby': 'qpu-brand-title',
    onCancel,
  },
  React.createElement('form', { onSubmit: submit, autoComplete: 'off' },
    React.createElement('div', { className: 'qpu-row qpu-dialog-title' },
      React.createElement('h2', { id: 'qpu-brand-title' }, translate(rule ? 'brandEditTitle' : 'brandAddTitle')),
      React.createElement('button', {
        type: 'button', className: 'qpu-x', 'aria-label': translate('close'), onClick: () => { if (!busy) props.onClose(); },
      }, React.createElement(Icon, { name: 'close-x' }))),
    React.createElement('div', { className: 'qpu-local-note' },
      React.createElement(Icon, { name: 'shield' }),
      React.createElement('div', null,
        React.createElement('strong', null, translate('brandNoteTitle')),
        React.createElement('br'),
        translate('brandNoteBody'))),
    React.createElement('div', { className: 'qpu-brand-fields' },
      React.createElement('label', { className: 'qpu-field' },
        translate('brandName'),
        React.createElement('input', {
          ref: labelRef,
          type: 'text',
          value: label,
          placeholder: translate('brandNamePlaceholder'),
          spellCheck: false,
          onChange: (event) => { setLabel(event.target.value); setError(''); },
        })),
      React.createElement('label', { className: 'qpu-field' },
        translate('brandPrefix'),
        React.createElement('input', {
          type: 'text',
          value: prefix,
          placeholder: translate('brandPrefixPlaceholder'),
          spellCheck: false,
          onChange: (event) => { setPrefix(event.target.value); setError(''); },
        }))),
    React.createElement('div', { className: 'qpu-row qpu-format-line' },
      React.createElement('span', null, translate('brandSeparator')),
      React.createElement('div', { className: 'qpu-format-choice', role: 'radiogroup', 'aria-label': translate('brandSeparator') },
        React.createElement('label', null,
          React.createElement('input', {
            type: 'radio', name: 'qpu-brand-sep', value: 'dash', checked: style === 'dash',
            onChange: () => setStyle('dash'),
          }),
          translate('brandDash')),
        React.createElement('label', null,
          React.createElement('input', {
            type: 'radio', name: 'qpu-brand-sep', value: 'space', checked: style === 'space',
            onChange: () => setStyle('space'),
          }),
          translate('brandSpace')))),
    React.createElement('div', { className: 'qpu-try-area' },
      React.createElement('label', { className: 'qpu-field' },
        translate('brandTrial'),
        React.createElement('input', {
          type: 'text',
          value: trial,
          placeholder,
          spellCheck: false,
          onChange: (event) => { setTrial(event.target.value); setError(''); },
        })),
      React.createElement('div', { className: 'qpu-trial-result' },
        React.createElement('span', null, translate('brandTrialResult')),
        React.createElement('strong', null, preview.name),
        preview.version === ''
          ? null
          : React.createElement('span', { className: 'qpu-version' }, preview.version)),
      React.createElement('div', { className: 'qpu-trial-note' },
        (tid !== '' && preview.name === '' ? translate('brandTrialUnparsed') : '') + note)),
    error === ''
      ? null
      : React.createElement('div', { className: 'qpu-alias-warning', role: 'alert' }, error),
    React.createElement('div', { className: 'qpu-edit-footer' },
      rule === null
        ? React.createElement('span')
        : React.createElement('button', {
          type: 'button', className: 'qpu-control qpu-delete-brand', disabled: busy, onClick: () => void remove(),
        }, translate('brandRemove')),
      React.createElement('div', { className: 'qpu-actions' },
        React.createElement('button', {
          type: 'button', className: 'qpu-action', disabled: busy, onClick: props.onClose,
        }, translate('cancel')),
        React.createElement('button', {
          type: 'submit', className: 'qpu-action qpu-primary', disabled: busy || !usable,
        }, busy ? translate('brandSaving') : translate('brandSave'))))));
}

/** Saved conversation-selector preview dialog. */
function SavedDialog(props) {
  const dialogRef = React.useRef(null);
  const closeRef = React.useRef(null);
  const [previewId, setPreviewId] = React.useState(props.saved[0]?.id ?? null);
  const onCancel = useDialog(dialogRef, closeRef, props.onClose);
  const chosen = props.saved.find((entry) => entry.id === previewId) ?? props.saved[0];
  const copy = props.saved.length === 0
    ? translate('savedNone')
    : fill(translate('savedCopy'), { count: props.saved.length }) + (props.unsaved ? ` ${translate('savedUnsaved')}` : '');
  return React.createElement('dialog', {
    ref: dialogRef,
    className: 'qpu-confirm qpu-model-dialog',
    'aria-labelledby': 'qpu-saved-title',
    onCancel,
  },
  React.createElement('div', { className: 'qpu-row qpu-dialog-title' },
    React.createElement('h2', { id: 'qpu-saved-title' }, translate('savedTitle')),
    React.createElement('button', {
      ref: closeRef, type: 'button', className: 'qpu-x', 'aria-label': translate('close'), onClick: props.onClose,
    }, React.createElement(Icon, { name: 'close-x' }))),
  React.createElement('p', null, copy),
  chosen === undefined
    ? null
    : React.createElement('div', { className: 'qpu-sample qpu-saved-chip' },
      React.createElement(ChatChip, {
        name: chosen.value.name,
        version: chosen.value.version,
        id: chosen.id,
        remainingPercent: props.remainingPercent,
        effort: chosen.effort,
      })),
  props.saved.length === 0
    ? null
    : React.createElement('div', { className: 'qpu-saved-list' },
      props.saved.map((entry) => React.createElement('button', {
        key: entry.id,
        type: 'button',
        className: 'qpu-saved-row',
        'aria-pressed': entry.id === chosen?.id,
        onClick: () => setPreviewId(entry.id),
      },
      React.createElement('span', { className: 'qpu-identity' },
        React.createElement('span', { className: 'qpu-saved-name' },
          entry.value.name === '' ? translate('savedMissingName') : entry.value.name,
          entry.value.version === ''
            ? null
            : React.createElement('span', { className: 'qpu-version' }, entry.value.version)),
        React.createElement('code', null, entry.id)),
      entry.id === chosen?.id ? React.createElement(Icon, { name: 'tick' }) : null))));
}

/** The provider-card picker. */
function ModelPicker({ endpointId = null, baseURL = '', scopeKey = '', remainingPercent = null, waitForSettings }) {
  const [phase, setPhase] = React.useState('loading');
  const [error, setError] = React.useState('');
  const [expanded, setExpanded] = React.useState(true);
  const [models, setModels] = React.useState([]);
  const [drafts, setDrafts] = React.useState({});
  const [committed, setCommitted] = React.useState({});
  const [preserved, setPreserved] = React.useState({ visible: [], overrides: {} });
  const [savedOrder, setSavedOrder] = React.useState([]);
  const [brandRules, setBrandRules] = React.useState([]);
  const [known, setKnown] = React.useState(() => new Set());
  const [reviewResults, setReviewResults] = React.useState({});
  const [busy, setBusy] = React.useState(undefined);
  const [note, setNote] = React.useState(undefined);
  const [query, setQuery] = React.useState('');
  const [onlySelected, setOnlySelected] = React.useState(false);
  const [currentBrand, setCurrentBrand] = React.useState('');
  const [freshOnly, setFreshOnly] = React.useState(false);
  const [brandMenuOpen, setBrandMenuOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState(null);
  const [brandDialog, setBrandDialog] = React.useState(null);
  const [savedOpen, setSavedOpen] = React.useState(false);
  const alive = React.useRef(true);
  const draftsRef = React.useRef(drafts);
  draftsRef.current = drafts;
  const committedRef = React.useRef(committed);
  committedRef.current = committed;
  const modelsRef = React.useRef(models);
  modelsRef.current = models;
  const knownRef = React.useRef(known);
  knownRef.current = known;
  const savedOrderRef = React.useRef(savedOrder);
  savedOrderRef.current = savedOrder;
  const preservedRef = React.useRef(preserved);
  preservedRef.current = preserved;
  const brandRulesRef = React.useRef(brandRules);
  brandRulesRef.current = brandRules;
  const knownReadyRef = React.useRef(false);
  const noteTimer = React.useRef(undefined);
  const brandsRef = React.useRef(null);
  const brandFilterRef = React.useRef(null);
  const storageScope = [scopeKey, endpointId ?? '', baseURL ?? ''].join('|');

  const showNote = React.useCallback((message) => {
    if (noteTimer.current !== undefined) window.clearTimeout(noteTimer.current);
    setNote(message);
    noteTimer.current = window.setTimeout(() => {
      if (alive.current) setNote(undefined);
    }, 3600);
  }, []);

  const adopt = React.useCallback((body, preserveDrafts) => {
    if (!alive.current) return;
    const raw = Array.isArray(body.models) ? body.models : [];
    const seen = new Set();
    const offered = [];
    for (const model of raw) {
      if (!model || typeof model.id !== 'string' || model.id === '' || seen.has(model.id)) continue;
      seen.add(model.id);
      offered.push(model);
    }
    const offeredIds = new Set(offered.map((model) => model.id));
    const nextBrandRules = sanitizeBrandRules(body.brandRules);
    const savedVisible = Array.isArray(body.visible)
      ? body.visible.filter((id) => typeof id === 'string')
      : [];
    const savedNamesRaw = body.modelNames !== null && typeof body.modelNames === 'object' && !Array.isArray(body.modelNames)
      ? body.modelNames
      : {};
    const savedNames = {};
    const unlistedOverrides = {};
    for (const [id, value] of Object.entries(savedNamesRaw)) {
      const clean = sanitizeOverrides(value);
      if (Object.keys(clean).length === 0) continue;
      if (offeredIds.has(id)) savedNames[id] = clean;
      else unlistedOverrides[id] = clean;
    }
    setPreserved({
      visible: savedVisible.filter((id) => !offeredIds.has(id)),
      overrides: unlistedOverrides,
    });
    setSavedOrder(savedVisible);

    let knownSet;
    if (!knownReadyRef.current) {
      const stored = readKnown(storageScope);
      const ids = stored === null ? [...offeredIds] : stored;
      if (stored === null) writeKnown(storageScope, ids);
      knownSet = new Set(ids);
      knownReadyRef.current = true;
    } else {
      knownSet = new Set(knownRef.current);
    }
    knownRef.current = knownSet;
    setKnown(new Set(knownSet));

    const isNewId = (id) => !knownSet.has(id);
    const nextCommitted = {};
    for (const model of offered) {
      const id = model.id;
      const picked = savedVisible.length > 0
        ? savedVisible.includes(id)
        : !isNewId(id);
      nextCommitted[id] = {
        picked,
        overrides: { ...(savedNames[id] ?? {}) },
        limits: body.modelLimits?.[id] ?? {},
      };
    }
    const previousIds = new Set(modelsRef.current.map((model) => model.id));
    const previousDrafts = draftsRef.current;
    const nextDrafts = {};
    for (const model of offered) {
      const id = model.id;
      const committedEntry = nextCommitted[id];
      const previous = previousIds.has(id) ? previousDrafts[id] : undefined;
      nextDrafts[id] = preserveDrafts && previous !== undefined ? previous : committedEntry;
    }
    const ordered = [...offered].sort((a, b) => (
      Number(isNewId(b.id)) - Number(isNewId(a.id))
      || Number(nextCommitted[b.id]?.picked) - Number(nextCommitted[a.id]?.picked)
    ));
    setModels(ordered);
    setDrafts(nextDrafts);
    setCommitted(nextCommitted);
    setBrandRules(nextBrandRules);
    brandRulesRef.current = nextBrandRules;
    setError('');
    setPhase(body.configured === false ? 'unconfigured' : 'ready');
  }, [storageScope]);

  const load = React.useCallback((force) => {
    setPhase('loading');
    setError('');
    void getJson(`/qwenplan-usage/provider/models${force ? '?refresh=1' : ''}`).then((body) => {
      adopt(body, false);
    }).catch((failure) => {
      if (!alive.current) return;
      setError(String(failure?.message ?? failure));
      setPhase('failed');
    });
  }, [adopt]);

  React.useEffect(() => {
    alive.current = true;
    // The endpoint determines both the picker key and its discovery storage.
    // Wait for it before requesting the list, including after a tab switch.
    if (!waitForSettings) load(false);
    return () => {
      alive.current = false;
      if (noteTimer.current !== undefined) window.clearTimeout(noteTimer.current);
    };
  }, [load, waitForSettings]);

  React.useEffect(() => {
    if (!brandMenuOpen) return undefined;
    const onDown = (event) => {
      if (brandsRef.current !== null && !brandsRef.current.contains(event.target)) setBrandMenuOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setBrandMenuOpen(false);
        brandFilterRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [brandMenuOpen]);

  const refresh = async () => {
    setBusy('refresh');
    try {
      const body = await getJson('/qwenplan-usage/provider/models?refresh=1');
      if (!alive.current) return;
      adopt(body, true);
      const ids = new Set();
      if (Array.isArray(body.models)) {
        for (const model of body.models) {
          if (model && typeof model.id === 'string') ids.add(model.id);
        }
      }
      const fresh = [...ids].filter((id) => !knownRef.current.has(id)).length;
      showNote(
        fill(translate('refreshDone'), { count: ids.size })
        + (fresh > 0 ? fill(translate('refreshNew'), { count: fresh }) : ''),
      );
    } catch (failure) {
      if (alive.current) showNote(`${translate('refreshFailed')}: ${String(failure?.message ?? failure)}`);
    } finally {
      if (alive.current) setBusy(undefined);
    }
  };

  const runProbe = async (model) => {
    const key = `${endpointId ?? ''}/${model.id}`;
    setReviewResults((current) => ({ ...current, [key]: { status: 'loading' } }));
    try {
      const outcome = await postJson('/qwenplan-usage/provider/review-check', {
        model: model.id,
        ...(endpointId === null ? {} : { endpoint: endpointId }),
      });
      if (!alive.current) return undefined;
      const status = outcome.ok === true ? 'ok' : 'no';
      const detail = outcome.ok === true
        ? [outcome.verdict, outcome.risk, `${outcome.latencyMs}ms`].filter(Boolean).join(' · ')
        : String(outcome.detail ?? outcome.verdict ?? '');
      setReviewResults((current) => ({ ...current, [key]: { status, detail } }));
      return status;
    } catch (failure) {
      if (!alive.current) return undefined;
      setReviewResults((current) => ({
        ...current,
        [key]: { status: 'error', detail: String(failure?.message ?? failure) },
      }));
      return 'error';
    }
  };

  const testPicked = async () => {
    const targets = modelsRef.current.filter((model) => draftsRef.current[model.id]?.picked);
    setBusy('test');
    let ok = 0;
    let no = 0;
    let failed = 0;
    for (const [index, model] of targets.entries()) {
      if (!alive.current) return;
      setNote(`${translate('testingPrefix')} ${index + 1}/${targets.length}`);
      const status = await runProbe(model);
      if (status === 'ok') ok += 1;
      else if (status === 'no') no += 1;
      else if (status === 'error') failed += 1;
    }
    if (alive.current) {
      setBusy(undefined);
      showNote(
        fill(translate('probeSummary'), { ok, no })
        + (failed > 0 ? fill(translate('probeSummaryFail'), { count: failed }) : ''),
      );
    }
  };

  const saveModels = async () => {
    const offered = modelsRef.current;
    const offerIds = new Set(offered.map((model) => model.id));
    const draftState = draftsRef.current;
    const committedState = committedRef.current;
    const rules = brandRulesRef.current;
    const selected = offered.filter((model) => draftState[model.id]?.picked).map((model) => model.id);
    if (selected.length === 0) return;
    const selectedSet = new Set(selected);
    const previousOrder = savedOrderRef.current;
    const kept = previousOrder.filter((id) => offerIds.has(id) && selectedSet.has(id));
    const added = selected.filter((id) => !kept.includes(id));
    const nextVisible = [...kept, ...added, ...preservedRef.current.visible];
    const nextNames = { ...preservedRef.current.overrides };
    const limitEdits = [];
    const normalized = {};
    const dirtyIds = new Set();
    for (const model of offered) {
      const draft = draftState[model.id] ?? { picked: false, overrides: {} };
      const previous = committedState[model.id] ?? { picked: false, overrides: {} };
      const resolved = QwenModelNames.resolve(model.id, draft.overrides, rules);
      const diff = QwenModelNames.diff(model.id, resolved.name, resolved.version, rules);
      if (draftChanged(draft, previous)) {
        dirtyIds.add(model.id);
      }
      if (!sameLimits(draft.limits, previous.limits)) {
        const path = ['providers', ROUTE, 'modelLimits', model.id];
        limitEdits.push(Object.keys(draft.limits).length
          ? { op: 'set', path, value: draft.limits }
          : { op: 'unset', path });
      }
      normalized[model.id] = { ...draft, overrides: diff };
      if (Object.keys(diff).length > 0) nextNames[model.id] = diff;
    }
    setBusy('save');
    try {
      await mutateSettings([
        { op: 'set', path: ['providers', ROUTE, 'visibleModels'], value: nextVisible },
        { op: 'set', path: ['providers', ROUTE, 'modelNames'], value: nextNames },
        ...limitEdits,
      ], await readRevision());
      if (!alive.current) return;
      const nextKnown = new Set(knownRef.current);
      for (const model of offered) {
        if (normalized[model.id].picked || dirtyIds.has(model.id)) nextKnown.add(model.id);
      }
      writeKnown(storageScope, nextKnown);
      knownRef.current = nextKnown;
      const ordered = [...offered].sort((a, b) => (
        Number(!nextKnown.has(b.id)) - Number(!nextKnown.has(a.id))
        || Number(normalized[b.id]?.picked) - Number(normalized[a.id]?.picked)
      ));
      knownRef.current = nextKnown;
      setKnown(nextKnown);
      committedRef.current = normalized;
      setCommitted(normalized);
      setDrafts(normalized);
      setSavedOrder(nextVisible);
      setModels(ordered);
      if (freshOnly && !ordered.some((model) => !nextKnown.has(model.id))) setFreshOnly(false);
      showNote(fill(translate('savedModels'), { count: selected.length }));
    } catch (failure) {
      if (alive.current) showNote(`${translate('failed')}: ${String(failure?.message ?? failure)}`);
    } finally {
      if (alive.current) setBusy(undefined);
    }
  };

  const saveBrandRule = async (rule) => {
    const current = brandRulesRef.current;
    const existing = brandDialog?.rule ?? null;
    const nextRules = existing === null
      ? [...current, rule]
      : current.map((entry) => (entry.prefix === existing.prefix ? rule : entry));
    try {
      await mutateSettings([
        { op: 'set', path: ['providers', ROUTE, 'brandRules'], value: nextRules },
      ], await readRevision());
      if (!alive.current) return false;
      brandRulesRef.current = nextRules;
      setBrandRules(nextRules);
      if (existing !== null && currentBrand === existing.prefix) setCurrentBrand(rule.prefix);
      showNote(translate('brandSaved'));
      return true;
    } catch (failure) {
      if (alive.current) showNote(`${translate('failed')}: ${String(failure?.message ?? failure)}`);
      return false;
    }
  };

  const deleteBrandRule = async (rule) => {
    const nextRules = brandRulesRef.current.filter((entry) => entry.prefix !== rule.prefix);
    try {
      await mutateSettings([
        { op: 'set', path: ['providers', ROUTE, 'brandRules'], value: nextRules },
      ], await readRevision());
      if (!alive.current) return false;
      brandRulesRef.current = nextRules;
      setBrandRules(nextRules);
      if (currentBrand === rule.prefix) setCurrentBrand('');
      showNote(translate('brandRemoved'));
      return true;
    } catch (failure) {
      if (alive.current) showNote(`${translate('failed')}: ${String(failure?.message ?? failure)}`);
      return false;
    }
  };

  const freshCount = models.filter((model) => !known.has(model.id)).length;
  const brandOptions = [
    { prefix: '', label: translate('brandAll') },
    ...QwenModelNames.defaults,
    ...brandRules,
    ...(models.some((model) => brandPrefixOf(model.id, brandRules) === '*')
      ? [{ prefix: '*', label: translate('brandOther') }]
      : []),
  ];

  React.useEffect(() => {
    if (freshCount === 0 && freshOnly) setFreshOnly(false);
  }, [freshCount, freshOnly]);

  React.useEffect(() => {
    if (currentBrand !== '' && !brandOptions.some((entry) => entry.prefix === currentBrand)) {
      setCurrentBrand('');
    }
  }, [currentBrand, brandRules, models]);

  const loading = phase === 'loading' && models.length === 0;
  if (!loading && (phase === 'failed' || phase === 'unconfigured' || models.length === 0)) {
    const message = phase === 'failed'
      ? `${translate('loadFailed')}${error === '' ? '' : `（${error}）`}`
      : translate(phase === 'unconfigured' ? 'unconfigured' : 'empty');
    return React.createElement('div', { className: 'qpu-picker-state' },
      React.createElement('div', { className: 'qpu-picker-state-copy' },
        React.createElement('span', { className: `qpu-picker-state-title${phase === 'failed' ? ' is-error' : ''}` }, message),
        phase === 'failed' ? React.createElement('span', { className: 'qpu-picker-state-detail' }, translate('loadFailedHint')) : null),
      React.createElement('button', {
        type: 'button', className: 'qpu-action', disabled: busy !== undefined,
        onClick: () => (phase === 'failed' ? load(true) : void refresh()),
      }, busy === 'refresh' ? translate('refreshBusy') : translate('refresh')));
  }

  const frozen = loading || busy !== undefined;
  const selected = models.filter((model) => drafts[model.id]?.picked).length;
  const changed = models.filter((model) => {
    const draft = drafts[model.id] ?? { picked: false, overrides: {} };
    const saved = committed[model.id] ?? { picked: false, overrides: {} };
    return draftChanged(draft, saved);
  }).length;
  const resolvedNames = {};
  for (const model of models) {
    resolvedNames[model.id] = QwenModelNames.resolve(model.id, drafts[model.id]?.overrides ?? {}, brandRules);
  }
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = (model) => {
    if (currentBrand !== '' && brandPrefixOf(model.id, brandRules) !== currentBrand) return false;
    if (freshOnly && known.has(model.id)) return false;
    if (onlySelected && !drafts[model.id]?.picked) return false;
    if (terms.length === 0) return true;
    const value = resolvedNames[model.id];
    const guess = QwenModelNames.suggest(model.id, brandRules);
    const text = [model.id, value.name, value.version, guess.name, guess.version].join(' ').toLowerCase();
    return terms.every((term) => text.includes(term));
  };
  const visibleModels = models.filter(matches);
  const currentBrandLabel = brandOptions.find((entry) => entry.prefix === currentBrand)?.label ?? translate('brandAll');
  const filtered = query.trim() !== '' || currentBrand !== '' || freshOnly || onlySelected;
  const hasUnpicked = visibleModels.some((model) => !drafts[model.id]?.picked);
  const hasPicked = visibleModels.some((model) => drafts[model.id]?.picked);
  const emptyText = onlySelected && selected === 0 ? translate('emptyOnlySelected') : translate('emptyFilter');
  const editingModel = editingId === null ? undefined : models.find((model) => model.id === editingId);
  const savedModels = models
    .filter((model) => committed[model.id]?.picked)
    .map((model) => ({
      id: model.id,
      effort: model.defaultEffort,
      value: QwenModelNames.resolve(model.id, committed[model.id]?.overrides ?? {}, brandRules),
    }));

  const toggleModel = (id, picked) => {
    setDrafts((current) => ({
      ...current,
      [id]: {
        ...current[id],
        picked,
      },
    }));
  };

  const selectMatched = (value) => {
    setDrafts((current) => {
      const next = { ...current };
      for (const model of visibleModels) {
        next[model.id] = {
          ...current[model.id],
          picked: value,
        };
      }
      return next;
    });
  };

  const openBrandDialog = (rule) => {
    setBrandMenuOpen(false);
    setBrandDialog({ rule });
  };

  const header = React.createElement('div', { className: 'qpu-models-top qpu-row qpu-section-head' },
    React.createElement('div', { className: 'qpu-section-intro' },
      React.createElement('div', { className: 'qpu-title' },
        React.createElement('h2', null,
          React.createElement('button', {
            type: 'button',
            className: 'qpu-fold',
            disabled: loading,
            onClick: () => setExpanded((current) => !current),
            'aria-expanded': expanded,
            'aria-controls': 'qpu-model-body',
            title: expanded ? translate('collapse') : translate('expand'),
          },
          React.createElement(Icon, { name: 'stack' }),
          React.createElement('span', { className: 'qpu-section-name' }, translate('title')),
          React.createElement(Icon, { name: 'down', className: 'qpu-arrow' }))),
        React.createElement('span', { className: 'qpu-count', 'aria-live': 'polite' },
          loading ? React.createElement('span', { className: 'qpu-picker-spinner', 'aria-hidden': 'true' }) : null,
          loading ? translate('loadingModels') : fill(translate('count'), { picked: selected, total: models.length })),
        expanded && freshCount > 0
          ? React.createElement('button', {
            type: 'button',
            className: 'qpu-fresh-filter',
            'aria-pressed': freshOnly,
            onClick: () => {
              const next = !freshOnly;
              setFreshOnly(next);
              if (next) {
                setOnlySelected(false);
                setQuery('');
                setCurrentBrand('');
                setBrandMenuOpen(false);
              }
            },
          }, fill(translate('newFilter'), { count: freshCount }))
          : null),
      expanded
        ? React.createElement('p', { className: 'qpu-notice qpu-subtitle' }, translate('hint'))
        : null),
    expanded
      ? React.createElement('div', { className: 'qpu-choice-tools' },
        React.createElement('div', { className: 'qpu-brands', ref: brandsRef },
          React.createElement('button', {
            ref: brandFilterRef,
            type: 'button',
            className: 'qpu-brand-filter',
            disabled: loading,
            'aria-expanded': brandMenuOpen,
            'aria-controls': 'qpu-brand-menu',
            onClick: () => setBrandMenuOpen((current) => !current),
          },
          React.createElement('span', null, currentBrandLabel),
          React.createElement(Icon, { name: 'down', className: 'qpu-icon-small' })),
          brandMenuOpen
            ? React.createElement('div', { id: 'qpu-brand-menu', className: 'qpu-brand-menu' },
              React.createElement('div', { className: 'qpu-brand-list' },
                brandOptions.map((entry) => {
                  const count = entry.prefix === ''
                    ? models.length
                    : models.filter((model) => brandPrefixOf(model.id, brandRules) === entry.prefix).length;
                  return React.createElement('div', { key: entry.prefix === '' ? '*' : entry.prefix, className: 'qpu-brand-entry' },
                    React.createElement('button', {
                      type: 'button',
                      className: 'qpu-brand-link',
                      'aria-pressed': currentBrand === entry.prefix,
                      title: entry.label,
                      onClick: () => {
                        setCurrentBrand(entry.prefix);
                        setBrandMenuOpen(false);
                        brandFilterRef.current?.focus();
                      },
                    },
                    React.createElement(Icon, { name: 'tick' }),
                    React.createElement('span', null, entry.label),
                    React.createElement('small', null, String(count))),
                    brandRules.some((rule) => rule.prefix === entry.prefix)
                      ? React.createElement('button', {
                        type: 'button',
                        className: 'qpu-mini-edit',
                        title: translate('brandEditTitle'),
                        'aria-label': `${translate('brandEditTitle')}: ${entry.label}`,
                        onClick: () => openBrandDialog(brandRules.find((rule) => rule.prefix === entry.prefix)),
                      }, React.createElement(Icon, { name: 'pencil' }))
                      : null);
                })),
              React.createElement('button', {
                type: 'button', className: 'qpu-add-brand', onClick: () => openBrandDialog(null),
              },
              React.createElement(Icon, { name: 'plus', className: 'qpu-icon-small' }),
              translate('brandAdd')))
            : null),
        React.createElement('label', { className: 'qpu-search' },
          React.createElement(Icon, { name: 'search', className: 'qpu-icon-small' }),
          React.createElement('input', {
            type: 'search',
            value: query,
            disabled: frozen,
            placeholder: translate('searchPlaceholder'),
            'aria-label': translate('searchPlaceholder'),
            autoComplete: 'off',
            onChange: (event) => setQuery(event.target.value),
          })),
        React.createElement('label', { className: 'qpu-switch' },
          React.createElement('span', { className: 'qpu-switch-box' },
            React.createElement('input', {
              type: 'checkbox',
              role: 'switch',
              checked: onlySelected,
              disabled: frozen,
              onChange: (event) => {
                const next = event.target.checked;
                setOnlySelected(next);
                if (next) setFreshOnly(false);
              },
            }),
            React.createElement('span', { className: 'qpu-switch-knob', 'aria-hidden': 'true' })),
          React.createElement('span', null, translate('onlySelected'))))
      : null);

  if (!expanded) {
    return React.createElement('div', { className: 'qpu-picker' }, header);
  }

  const rows = visibleModels.map((model, index) => {
    const draft = drafts[model.id] ?? { picked: false, overrides: {} };
    const saved = committed[model.id] ?? { picked: false, overrides: {} };
    const value = resolvedNames[model.id];
    const isNew = !known.has(model.id);
    const dirty = draftChanged(draft, saved);
    const review = reviewFor(model, endpointId, reviewResults, false, busy);
    const checkId = `qpu-model-pick-${index}`;
    return React.createElement('div', {
      key: model.id,
      className: `qpu-model${draft.picked ? ' is-checked' : ''}${dirty ? ' is-dirty' : ''}`,
      'data-id': model.id,
    },
    React.createElement('div', { className: 'qpu-row-main' },
      React.createElement('span', { className: 'qpu-check' },
        React.createElement('input', {
          id: checkId,
          type: 'checkbox',
          checked: draft.picked,
          disabled: frozen,
          'aria-label': [value.name || model.id, value.version].filter(Boolean).join(' '),
          onChange: (event) => toggleModel(model.id, event.target.checked),
        }),
        React.createElement('span', { className: 'qpu-check-mark', 'aria-hidden': 'true' },
          React.createElement(Icon, { name: 'tick' }))),
      React.createElement('span', { className: 'qpu-identity' },
        React.createElement('span', { className: 'qpu-model-name' },
          React.createElement('label', {
            className: `qpu-name-part${value.name === '' ? ' is-unset' : ''}`,
            htmlFor: checkId,
            title: value.name === '' ? model.id : value.name,
          }, value.name === '' ? translate('pendingName') : value.name),
          value.version === ''
            ? null
            : React.createElement('span', { className: 'qpu-version', title: value.version }, value.version),
          isNew ? React.createElement('span', { className: 'qpu-new-label' }, translate('newLabel')) : null,
          React.createElement('button', {
            type: 'button',
            className: `qpu-edit-name${isNew ? ' is-new' : ''}`,
            title: translate('editTitle'),
            'aria-label': `${translate('editTitle')}: ${model.id}`,
            disabled: frozen,
            onClick: () => setEditingId(model.id),
          },
          React.createElement(Icon, { name: 'pencil' }),
          isNew ? React.createElement('span', null, translate('nameButton')) : null)),
        React.createElement('code', { className: 'qpu-model-id', title: model.id }, model.id))),
    React.createElement('span', {
      className: 'qpu-review' + reviewClass(review.type),
      role: 'status',
      title: review.detail,
    }, review.text),
    React.createElement('button', {
      type: 'button',
      className: 'qpu-test',
      title: review.detail ?? review.action,
      disabled: frozen || review.disabled,
      onClick: () => void runProbe(model),
    }, review.action));
  });

  const body = React.createElement('div', { id: 'qpu-model-body' },
    React.createElement('div', {
      className: loading ? 'qpu-scroll is-loading' : 'qpu-scroll', role: 'region', 'aria-label': translate('title'),
      'aria-busy': loading || busy === 'refresh', tabIndex: loading ? -1 : 0,
    },
    React.createElement('div', { className: 'qpu-model-grid', 'aria-hidden': loading || undefined },
      loading
        ? Array.from({ length: 14 }, (_, key) => React.createElement('div', { key, className: 'qpu-model-placeholder' }))
        : visibleModels.length === 0
          ? React.createElement('p', { className: 'qpu-model-empty' }, emptyText)
          : rows)),
    React.createElement('div', { className: 'qpu-row qpu-footer' },
      React.createElement('div', { className: 'qpu-actions' },
        React.createElement('button', {
          type: 'button', className: 'qpu-control',
          disabled: frozen || !hasUnpicked,
          onClick: () => selectMatched(true),
        }, filtered ? translate('selectAllMatched') : translate('selectAll')),
        React.createElement('button', {
          type: 'button', className: 'qpu-control',
          disabled: frozen || !hasPicked,
          onClick: () => selectMatched(false),
        }, filtered ? translate('clearAllMatched') : translate('clearAll')),
        React.createElement('span', { className: 'qpu-vr', 'aria-hidden': 'true' }),
        React.createElement('button', {
          type: 'button', className: 'qpu-control', disabled: frozen,
          onClick: () => void refresh(),
        },
        React.createElement(Icon, { name: 'reload', className: 'qpu-icon-small' }),
        React.createElement('span', { className: 'qpu-refresh-label' },
          React.createElement('span', { 'aria-hidden': busy === 'refresh' }, translate('refresh')),
          React.createElement('span', { 'aria-hidden': busy !== 'refresh' }, translate('refreshBusy')))),
        React.createElement('button', {
          type: 'button', className: 'qpu-control',
          disabled: frozen || selected === 0,
          onClick: () => void testPicked(),
        },
        React.createElement(Icon, { name: 'pulse' }),
        React.createElement('span', null, busy === 'test' ? `${translate('testingPrefix')}…` : translate('testPicked')))),
      React.createElement('div', { className: 'qpu-save-group' },
        changed === 0
          ? null
          : React.createElement('span', { className: 'qpu-changed', role: 'status' },
            fill(translate('changed'), { count: changed })),
        React.createElement('button', {
          type: 'button', className: 'qpu-control', disabled: frozen,
          onClick: () => setSavedOpen(true),
        },
        React.createElement(Icon, { name: 'eye' }),
        React.createElement('span', null, translate('previewButton'))),
        React.createElement('button', {
          type: 'button', className: 'qpu-action qpu-primary',
          disabled: frozen || selected === 0,
          onClick: () => void saveModels(),
        }, busy === 'save' ? translate('saving') : translate('save')))));

  return React.createElement('div', { className: 'qpu-picker' },
    header,
    body,
    note === undefined
      ? null
      : React.createElement('div', { className: 'qpu-tip', role: 'status' }, note),
    editingModel === undefined
      ? null
      : React.createElement(ModelDialog, {
        key: editingModel.id,
        model: editingModel,
        draft: drafts[editingModel.id] ?? { picked: false, overrides: {} },
        brandRules,
        isNew: !known.has(editingModel.id),
        resolvedNames,
        review: reviewFor(editingModel, endpointId, reviewResults, true, busy),
        remainingPercent,
        onProbe: () => { void runProbe(editingModel); },
        onApply: (result) => {
          const previous = committedRef.current[editingModel.id] ?? { picked: false, overrides: {} };
          setDrafts((current) => ({
            ...current,
            [editingModel.id]: result,
          }));
          const dirty = draftChanged(result, previous);
          setEditingId(null);
          if (dirty) showNote(translate('applyNote'));
        },
        onClose: () => setEditingId(null),
      }),
    brandDialog === null
      ? null
      : React.createElement(BrandRuleDialog, {
        key: brandDialog.rule?.prefix ?? 'new',
        rule: brandDialog.rule,
        brandRules,
        models,
        onSave: saveBrandRule,
        onDelete: deleteBrandRule,
        onClose: () => setBrandDialog(null),
      }),
    savedOpen
      ? React.createElement(SavedDialog, {
        saved: savedModels,
        unsaved: changed > 0,
        remainingPercent,
        onClose: () => setSavedOpen(false),
      })
      : null);
}

/** Endpoint and model settings shared by the sidebar tab and DSH Settings → Models. */
export function ProviderSettings({ scopeKey = '', remainingPercent = null } = {}) {
  const [remote, setRemote] = React.useState(null);
  const [draft, setDraft] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState({ kind: 'idle', text: '' });
  const [loadError, setLoadError] = React.useState('');
  const [tests, setTests] = React.useState({});
  const alive = React.useRef(true);
  const savedEndpointRef = React.useRef(null);

  React.useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const loadSettings = React.useCallback(async () => {
    try {
      const body = await getJson('/qwenplan-usage/provider/settings');
      if (!alive.current) return;
      const incoming = body.endpoint ?? '';
      setRemote(body);
      if (savedEndpointRef.current === null || savedEndpointRef.current !== incoming) {
        setDraft(incoming);
      }
      savedEndpointRef.current = incoming;
      setLoadError('');
    } catch (failure) {
      if (!alive.current) return;
      setLoadError(String(failure?.message ?? failure));
    }
  }, []);

  React.useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useSettingsSync(() => {
    void loadSettings();
  });

  const locked = remote !== null && remote.endpointManaged === false;

  const save = async () => {
    if (!canSaveEndpoint(remote, draft)) return;
    setBusy(true);
    setStatus({ kind: 'idle', text: '' });
    try {
      await mutateSettings([{
        op: 'set',
        path: ['providers', ROUTE, 'tokenPlanEndpoint'],
        value: draft,
      }], await readRevision());
      if (!alive.current) return;
      setStatus({ kind: 'ok', text: translate('savedEndpoint') });
      await loadSettings();
    } catch (failure) {
      if (alive.current) setStatus({ kind: 'error', text: `${translate('failed')}: ${String(failure?.message ?? failure)}` });
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const testEndpoint = async (option) => {
    const key = option.id;
    setTests((current) => ({ ...current, [key]: { status: 'running' } }));
    try {
      const outcome = await postJson('/qwenplan-usage/provider/endpoint-test', {
        baseURL: option.baseURL,
        apiKeyEnv: option.apiKeyEnv,
      });
      if (!alive.current) return;
      setTests((current) => ({
        ...current,
        [key]: outcome.ok === true
          ? { status: 'ok', latencyMs: outcome.latencyMs }
          : { status: 'fail', error: outcome.error ?? `HTTP ${outcome.status ?? '?'}` },
      }));
    } catch (failure) {
      if (!alive.current) return;
      setTests((current) => ({ ...current, [key]: { status: 'fail', error: String(failure?.message ?? failure) } }));
    }
  };

  const waitForSettings = remote === null && loadError === '';
  const options = remote?.options ?? TOKEN_PLAN_ENDPOINTS;
  const statusNode = status.text === '' || status.kind === 'idle'
    ? null
    : React.createElement('span', {
      className: `qpu-inline-status${status.kind === 'error' ? ' is-error' : ' is-ok'}`,
      role: 'status',
    }, status.text);

  return React.createElement('div', { className: 'qpu-settings' },
    React.createElement('section', { className: 'qpu-card qpu-section' },
      React.createElement('div', { className: 'qpu-row qpu-section-head' },
        React.createElement('div', { className: 'qpu-section-intro' },
          React.createElement('h2', { className: 'qpu-title' },
            React.createElement(Icon, { name: 'server' }),
            React.createElement('span', { className: 'qpu-section-name' }, translate('endpoint'))),
          React.createElement('p', { className: 'qpu-subtitle' },
            translate(locked ? 'endpointPinned' : 'endpointHint')),
          locked && remote?.baseURL
            ? React.createElement('code', { className: 'qpu-pinned-url' }, remote.baseURL)
            : null,
          statusNode),
        React.createElement('div', { className: 'qpu-actions' },
          React.createElement('button', {
            type: 'button', className: 'qpu-action qpu-primary',
            disabled: busy || !canSaveEndpoint(remote, draft),
            onClick: () => void save(),
          }, busy ? translate('saving') : translate('endpointSave')))),
      remote === null && loadError !== ''
        ? React.createElement('div', { className: 'qpu-picker-state' },
          React.createElement('div', { className: 'qpu-picker-state-copy' },
            React.createElement('span', { className: 'qpu-picker-state-title is-error' },
              `${translate('endpointFailed')}：${loadError}`),
            React.createElement('button', {
              type: 'button', className: 'qpu-action', onClick: () => { void loadSettings(); },
            }, translate('endpointRetry'))))
        : React.createElement('div', {
          className: 'qpu-option-wrap', role: 'radiogroup', 'aria-busy': waitForSettings,
          'aria-label': translate(waitForSettings ? 'endpointLoading' : 'endpoint'),
        },
          ...options.map((option) => React.createElement(EndpointRow, {
            key: option.id,
            option,
            active: draft === option.id,
            locked,
            busy: busy || waitForSettings,
            test: tests[option.id],
            onSelect: (id) => { setDraft(id); setStatus({ kind: 'idle', text: '' }); },
            onTest: (item) => void testEndpoint(item),
          })))),
    React.createElement('section', { className: 'qpu-card qpu-models' },
      React.createElement(ModelPicker, {
        key: `${remote?.endpoint ?? 'none'}:${remote?.baseURL ?? 'none'}:${remote?.configured === true ? 1 : 0}:${scopeKey}`,
        endpointId: remote?.endpoint ?? null,
        baseURL: remote?.baseURL ?? '',
        waitForSettings,
        scopeKey,
        remainingPercent,
      })));
}

/** API key only in DSH Settings → Models. */
export function ProviderKeyCard() {
  const [ref, setRef] = React.useState('QWENCLOUD_TOKEN_PLAN_API_KEY');
  const [configured, setConfigured] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [draft, setDraft] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState({ kind: 'idle', text: '' });
  const alive = React.useRef(true);

  React.useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const refresh = React.useCallback(async () => {
    let resolvedRef = 'QWENCLOUD_TOKEN_PLAN_API_KEY';
    try {
      const body = await getJson('/qwenplan-usage/provider/settings');
      if (typeof body.apiKeyEnv === 'string' && body.apiKeyEnv !== '') resolvedRef = body.apiKeyEnv;
    } catch {
      // Keep the default reference.
    }
    if (!alive.current) return;
    setRef(resolvedRef);
    try {
      const remote = ctxRef && ctxRef.remote;
      const response = remote && remote.credentials && typeof remote.credentials.describe === 'function'
        ? await remote.credentials.describe([resolvedRef])
        : null;
      if (!alive.current) return;
      const info = response && response.ok === true ? response.value?.[resolvedRef] : undefined;
      setConfigured(info?.configured === true);
    } catch {
      if (alive.current) setConfigured(false);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const save = async () => {
    const value = draft.trim();
    if (value === '') {
      setStatus({ kind: 'error', text: translate('key.empty') });
      return;
    }
    const remote = ctxRef && ctxRef.remote;
    if (!remote || !remote.credentials || typeof remote.credentials.set !== 'function') {
      setStatus({ kind: 'error', text: translate('key.unavailable') });
      return;
    }
    setBusy(true);
    setStatus({ kind: 'idle', text: '' });
    try {
      const response = await remote.credentials.set(ref, value);
      if (!response || response.ok !== true) {
        throw new Error(response?.error?.message ?? translate('key.failed'));
      }
      if (!alive.current) return;
      setDraft('');
      setConfigured(true);
      setStatus({ kind: 'ok', text: translate('key.saved') });
    } catch (failure) {
      if (alive.current) {
        setStatus({ kind: 'error', text: `${translate('key.failed')}: ${String(failure?.message ?? failure)}` });
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const statusClass = status.kind === 'error' ? ' is-error' : status.kind === 'ok' ? ' is-ok' : '';
  return React.createElement('div', { className: 'qpu-key-card' },
    React.createElement('div', { className: 'qpu-card-head' },
      React.createElement('div', { className: 'qpu-card-heading' },
        React.createElement('h2', { className: 'qpu-card-title' }, translate('key.title')),
        React.createElement('p', { className: 'qpu-notice' }, translate('key.description'))),
      React.createElement('span', {
        className: `qpu-key-status${loading ? '' : configured ? ' is-ok' : ' is-missing'}`,
        role: 'status',
      },
      React.createElement('span', { className: 'qpu-key-dot', 'aria-hidden': 'true' }),
      loading ? translate('key.loading') : configured ? translate('key.configured') : translate('key.missing'))),
    React.createElement('label', { className: 'qpu-field-row' },
      React.createElement('span', { className: 'qpu-field-label' }, translate('key.label')),
      React.createElement('input', {
        type: 'password',
        className: 'qpu-input',
        value: draft,
        autoComplete: 'off',
        spellCheck: false,
        placeholder: translate('key.placeholder'),
        onChange: (event) => { setDraft(event.target.value); setStatus({ kind: 'idle', text: '' }); },
        onKeyDown: (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void save();
          }
        },
      })),
    React.createElement('div', { className: 'qpu-actions' },
      React.createElement('button', {
        type: 'button', className: 'qpu-button', disabled: busy || draft.trim() === '',
        onClick: () => void save(),
      }, busy ? translate('key.saving') : translate('key.save')),
      status.text === ''
        ? null
        : React.createElement('span', { className: `qpu-inline-status${statusClass}`, role: 'status' }, status.text)),
    React.createElement('p', { className: 'qpu-notice qpu-key-hint' }, translate('key.hint')));
}

export function attachProviderUi(ctx, react) {
  React = react;
  Icon = createIcon(react);
  ctxRef = ctx;
  translate = ctx.locale.bind(LOCALE);
  ctx.effect(() => ctx.locale.register(LOCALE, DICT), 'qwenplan-usage: settings dictionaries');
  ctx.effect(() => insertStyles(), 'qwenplan-usage: model selector accent');
}
