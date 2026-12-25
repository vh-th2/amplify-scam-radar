"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertSafeHost = assertSafeHost;
exports.handler = handler;
var promises_1 = require("node:dns/promises");
var node_net_1 = require("node:net");
var MAX_HOPS = 6;
var HOP_TIMEOUT_MS = 4000;
var MAX_URL_LENGTH = 2048;
var REDIRECT_PARAMS = new Set([
    'url',
    'redirect',
    'redirect_to',
    'redirect_uri',
    'next',
    'target',
    'dest',
    'destination',
    'r',
    'u',
    'return',
    'return_url',
    'continue',
    'go',
]);
var SHORTENERS = new Set([
    'bit.ly',
    'tinyurl.com',
    't.co',
    'goo.gl',
    'ow.ly',
    'is.gd',
    'buff.ly',
    'shorturl.at',
    'rb.gy',
    'cutt.ly',
]);
var BLOCKED_V4 = [
    [0x00000000, 0xff000000], // 0.0.0.0/8 (unspecified / "this" network)
    [0x0a000000, 0xff000000], // 10.0.0.0/8 (RFC1918)
    [0x64400000, 0xffc00000], // 100.64.0.0/10 (CGNAT)
    [0x7f000000, 0xff000000], // 127.0.0.0/8 (loopback)
    [0xa9fe0000, 0xffff0000], // 169.254.0.0/16 (link-local / IMDS)
    [0xac100000, 0xfff00000], // 172.16.0.0/12 (RFC1918)
    [0xc0a80000, 0xffff0000], // 192.168.0.0/16 (RFC1918)
    [0xe0000000, 0xf0000000], // 224.0.0.0/4 (multicast)
];
function isBlockedIp(ip) {
    var clean = ip.replace(/^::ffff:/i, '');
    var family = node_net_1.default.isIP(clean);
    if (family === 4) {
        var num_1 = clean.split('.').reduce(function (acc, octet) { return (acc << 8) + Number(octet); }, 0) >>> 0;
        return BLOCKED_V4.some(function (_a) {
            var base = _a[0], mask = _a[1];
            return (num_1 & mask) === (base & mask);
        });
    }
    if (family === 6) {
        var lower = clean.toLowerCase();
        return (lower === '::' ||
            lower === '::1' ||
            lower.startsWith('fe80:') ||
            lower.startsWith('fc') ||
            lower.startsWith('fd') ||
            lower.startsWith('ff'));
    }
    return true;
}
function assertSafeHost(hostname) {
    return __awaiter(this, void 0, void 0, function () {
        var clean, records;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    clean = hostname.trim().replace(/^\[|\]$/g, '').toLowerCase();
                    if (!clean || clean === 'localhost' || clean.endsWith('.localhost')) {
                        throw new Error('Blocked local hostname');
                    }
                    if (node_net_1.default.isIP(clean)) {
                        if (isBlockedIp(clean)) {
                            throw new Error('Blocked IP literal');
                        }
                        return [2 /*return*/];
                    }
                    return [4 /*yield*/, promises_1.default.lookup(clean, { all: true })];
                case 1:
                    records = _a.sent();
                    if (!records.length || records.some(function (r) { return isBlockedIp(r.address); })) {
                        throw new Error('Hostname resolved to blocked or private IP');
                    }
                    return [2 /*return*/];
            }
        });
    });
}
function defangUrl(raw) {
    return raw
        .replace(/^https?:\/\//i, function (m) { return m.toLowerCase().replace('http', 'hxxp'); })
        .replace(/\./g, '[.]');
}
function collectUrlFlags(parsed, flags) {
    var host = parsed.hostname.toLowerCase();
    if (SHORTENERS.has(host))
        flags.add('Known URL shortener');
    if (host.startsWith('xn--') || parsed.href.toLowerCase().includes('xn--')) {
        flags.add('Punycode / IDN homoglyph');
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host))
        flags.add('IP-literal host');
    if (parsed.username || parsed.password)
        flags.add('Embedded credentials in URL');
    if (host.split('.').length >= 4)
        flags.add('Deep subdomain chain');
    if (/\/redirect\/\d+/i.test(parsed.pathname))
        flags.add('Path-based redirect chain');
    for (var _i = 0, _a = parsed.searchParams.entries(); _i < _a.length; _i++) {
        var _b = _a[_i], key = _b[0], value = _b[1];
        var param = key.toLowerCase();
        if (!REDIRECT_PARAMS.has(param))
            continue;
        flags.add("Redirect query parameter (".concat(param, ")"));
        try {
            var decoded = decodeURIComponent(value).trim();
            var target = new URL(/^https?:\/\//i.test(decoded) ? decoded : "https://".concat(decoded));
            var targetHost = target.hostname.toLowerCase();
            if (targetHost &&
                targetHost !== host &&
                !targetHost.endsWith(".".concat(host))) {
                flags.add("Cross-origin redirect target (".concat(targetHost, ")"));
            }
        }
        catch (_c) {
            flags.add("Encoded/unparsed redirect target in ?".concat(param));
        }
    }
}
function parseInputUrl(rawInput) {
    var trimmed = rawInput.trim();
    if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
        throw new Error('URL is missing or exceeds maximum length');
    }
    var normalized = /^https?:\/\//i.test(trimmed) ? trimmed : "https://".concat(trimmed);
    var parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Only http and https schemes are allowed');
    }
    if (parsed.username || parsed.password) {
        throw new Error('Embedded credentials are not allowed');
    }
    return parsed;
}
function fetchHop(url, method) {
    return __awaiter(this, void 0, void 0, function () {
        var controller, timer;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    controller = new AbortController();
                    timer = setTimeout(function () { return controller.abort(); }, HOP_TIMEOUT_MS);
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, , 3, 4]);
                    return [4 /*yield*/, fetch(url, {
                            method: method,
                            redirect: 'manual',
                            signal: controller.signal,
                            headers: {
                                'User-Agent': 'VigilHopProxy/1.0 (+no-browser-sandbox)',
                                Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
                            },
                        })];
                case 2: return [2 /*return*/, _a.sent()];
                case 3:
                    clearTimeout(timer);
                    return [7 /*endfinally*/];
                case 4: return [2 /*return*/];
            }
        });
    });
}
function jsonResponse(statusCode, payload) {
    return {
        statusCode: statusCode,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
        },
        body: JSON.stringify(payload),
    };
}
function handler(event) {
    return __awaiter(this, void 0, void 0, function () {
        var rawUrl, decodedBody, parsedBody, currentUrl, flags, hops, seenUrls, truncated, step, href, err_1, response, err_2, locationHeader, isRedirect, nextUrl, responseBody;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    if (!event.body) {
                        return [2 /*return*/, jsonResponse(400, { error: 'Request body is required' })];
                    }
                    rawUrl = '';
                    try {
                        decodedBody = event.isBase64Encoded
                            ? Buffer.from(event.body, 'base64').toString('utf8')
                            : event.body;
                        parsedBody = JSON.parse(decodedBody);
                        if (typeof parsedBody.url !== 'string') {
                            return [2 /*return*/, jsonResponse(400, { error: 'Field "url" must be a string' })];
                        }
                        rawUrl = parsedBody.url;
                    }
                    catch (_b) {
                        return [2 /*return*/, jsonResponse(400, { error: 'Invalid JSON body' })];
                    }
                    try {
                        currentUrl = parseInputUrl(rawUrl);
                    }
                    catch (err) {
                        return [2 /*return*/, jsonResponse(400, {
                                error: err instanceof Error ? err.message : 'Invalid URL',
                            })];
                    }
                    flags = new Set();
                    hops = [];
                    seenUrls = new Set();
                    truncated = false;
                    step = 1;
                    _a.label = 1;
                case 1:
                    if (!(step <= MAX_HOPS)) return [3 /*break*/, 13];
                    href = currentUrl.toString();
                    if (seenUrls.has(href)) {
                        flags.add('Redirect loop detected');
                        truncated = true;
                        return [3 /*break*/, 13];
                    }
                    seenUrls.add(href);
                    collectUrlFlags(currentUrl, flags);
                    _a.label = 2;
                case 2:
                    _a.trys.push([2, 4, , 5]);
                    return [4 /*yield*/, assertSafeHost(currentUrl.hostname)];
                case 3:
                    _a.sent();
                    return [3 /*break*/, 5];
                case 4:
                    err_1 = _a.sent();
                    hops.push({
                        step: step,
                        url: href,
                        defangedUrl: defangUrl(href),
                        status: 'BLOCKED',
                        note: err_1 instanceof Error ? err_1.message : 'SSRF guard blocked host',
                    });
                    flags.add('Blocked SSRF / private target');
                    truncated = true;
                    return [3 /*break*/, 13];
                case 5:
                    response = void 0;
                    _a.label = 6;
                case 6:
                    _a.trys.push([6, 10, , 11]);
                    return [4 /*yield*/, fetchHop(href, 'HEAD')];
                case 7:
                    response = _a.sent();
                    if (!(response.status === 405 || response.status === 501)) return [3 /*break*/, 9];
                    return [4 /*yield*/, fetchHop(href, 'GET')];
                case 8:
                    response = _a.sent();
                    _a.label = 9;
                case 9: return [3 /*break*/, 11];
                case 10:
                    err_2 = _a.sent();
                    hops.push({
                        step: step,
                        url: href,
                        defangedUrl: defangUrl(href),
                        status: 'ERR',
                        note: err_2 instanceof Error ? err_2.message : 'Hop request failed',
                    });
                    truncated = true;
                    return [3 /*break*/, 13];
                case 11:
                    locationHeader = response.headers.get('location');
                    isRedirect = response.status >= 300 && response.status < 400 && Boolean(locationHeader);
                    hops.push({
                        step: step,
                        url: href,
                        defangedUrl: defangUrl(href),
                        status: response.status,
                        note: isRedirect
                            ? "Location -> ".concat(new URL(locationHeader, href).hostname.toLowerCase())
                            : 'Terminal hop (no body read)',
                    });
                    if (!isRedirect || !locationHeader) {
                        return [3 /*break*/, 13];
                    }
                    try {
                        nextUrl = parseInputUrl(new URL(locationHeader, href).toString());
                        currentUrl = nextUrl;
                    }
                    catch (_c) {
                        flags.add('Unsafe or unparseable Location header');
                        truncated = true;
                        return [3 /*break*/, 13];
                    }
                    if (step === MAX_HOPS) {
                        truncated = true;
                    }
                    _a.label = 12;
                case 12:
                    step += 1;
                    return [3 /*break*/, 1];
                case 13:
                    // Intentionally log only coarse metadata (no raw URL, query params, or PII).
                    console.info(JSON.stringify({
                        event: 'hop_inspect_completed',
                        hopCount: hops.length,
                        flagCount: flags.size,
                        truncated: truncated,
                    }));
                    responseBody = {
                        hops: hops,
                        flags: Array.from(flags),
                        truncated: truncated,
                        enrichment: { status: 'skipped' },
                    };
                    return [2 /*return*/, jsonResponse(200, responseBody)];
            }
        });
    });
}
