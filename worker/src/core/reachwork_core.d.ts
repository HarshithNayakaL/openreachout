/* tslint:disable */
/* eslint-disable */

export function agentRequest(lead: any, max_tokens: number): any;

export function aiError(provider: string, status: number): string;

export function aiLabel(provider: string): string;

/**
 * Returns `[inputTokens, outputTokens]`.
 */
export function aiUsage(provider: string, value: any): Float64Array;

export function composeLinks(email: string, subject: string, body: string): any;

export function decisionsParse(value: any, count: number, policy: any, evaluated_at: number): any;

export function decisionsRequest(criteria: any, leads: any): any;

export function defaultPolicy(): any;

export function demoDraft(lead: any, brief: any): any;

export function demoLeads(limit: number): any;

/**
 * Returns `{ path, body }` for a structured draft request.
 */
export function draftRequest(provider: string, model: string, lead: any, brief: any): any;

export function emailFindBody(full_name: string, domain: string): any;

/**
 * Returns `{ notes, sources }`.
 */
export function extractNotes(value: any): any;

export function formulaSafe(text: string): string;

export function interpret(text: string): any;

export function leadFromJson(value: any): any;

export function listName(criteria: any, raw: string): string;

export function lookupCacheKey(lead: any, domain: string): string;

export function normalizePeople(value: any, limit: number): any;

export function parseDraft(provider: string, value: any): any;

export function peopleSearchBody(criteria: any, desired_count: number): any;

export function publicWebsite(raw: string): boolean;

export function safeUrl(raw: string): string;

export function textValid(text: string, max: number): boolean;

export function tregError(status: number): string;

export function validEmail(value: string): boolean;

export function validInteractionId(id: string): boolean;

/**
 * Returns null when the brief is valid, otherwise the user-facing error message.
 */
export function validateBrief(brief: any): string | undefined;

/**
 * Returns null when the qualification policy is valid, otherwise the message.
 */
export function validatePolicy(policy: any): string | undefined;

export function verification(status: string, verified: boolean): string;

export function websiteDomain(website: string): string | undefined;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly agentRequest: (a: any, b: number) => [number, number, number];
    readonly aiError: (a: number, b: number, c: number) => [number, number];
    readonly aiLabel: (a: number, b: number) => [number, number];
    readonly aiUsage: (a: number, b: number, c: any) => [number, number, number, number];
    readonly composeLinks: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly decisionsParse: (a: any, b: number, c: any, d: number) => [number, number, number];
    readonly decisionsRequest: (a: any, b: any) => [number, number, number];
    readonly defaultPolicy: () => [number, number, number];
    readonly demoDraft: (a: any, b: any) => [number, number, number];
    readonly demoLeads: (a: number) => [number, number, number];
    readonly draftRequest: (a: number, b: number, c: number, d: number, e: any, f: any) => [number, number, number];
    readonly emailFindBody: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly extractNotes: (a: any) => [number, number, number];
    readonly formulaSafe: (a: number, b: number) => [number, number];
    readonly interpret: (a: number, b: number) => [number, number, number];
    readonly leadFromJson: (a: any) => [number, number, number];
    readonly listName: (a: any, b: number, c: number) => [number, number, number, number];
    readonly lookupCacheKey: (a: any, b: number, c: number) => [number, number, number, number];
    readonly normalizePeople: (a: any, b: number) => [number, number, number];
    readonly parseDraft: (a: number, b: number, c: any) => [number, number, number];
    readonly peopleSearchBody: (a: any, b: number) => [number, number, number];
    readonly publicWebsite: (a: number, b: number) => number;
    readonly safeUrl: (a: number, b: number) => [number, number];
    readonly textValid: (a: number, b: number, c: number) => number;
    readonly tregError: (a: number) => [number, number];
    readonly validEmail: (a: number, b: number) => number;
    readonly validInteractionId: (a: number, b: number) => number;
    readonly validateBrief: (a: any) => [number, number, number, number];
    readonly validatePolicy: (a: any) => [number, number, number, number];
    readonly verification: (a: number, b: number, c: number) => [number, number];
    readonly websiteDomain: (a: number, b: number) => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
