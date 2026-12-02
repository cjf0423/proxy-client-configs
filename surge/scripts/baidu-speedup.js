// 百度网盘提速券 - Surge http-response 脚本
// 逻辑移植自 Futureppo/fuck_baidunetdisk 的 common.go：
//   1) strategyguideconfig (sid=22)：改写响应，伪造 10 张"极速下载券"
//   2) priviledge consume (type=1)：整体替换响应体，返回提速时长与随机 token
// 仅供个人学习研究，使用风险自负。

const url = $request.url;
const arg = ($argument || "").toString().replace(/\D/g, "");
const duration = parseInt(arg, 10) > 0 ? parseInt(arg, 10) : 300;

const hasParam = (k, v) => new RegExp("[?&]" + k + "=" + v + "(&|$)").test(url);

function randHex(bytes) {
  let s = "";
  for (let i = 0; i < bytes; i++) s += ("0" + Math.floor(Math.random() * 256).toString(16)).slice(-2);
  return s;
}

function fixHeaders(h, len) {
  const out = {};
  for (const k in (h || {})) {
    const lk = k.toLowerCase();
    if (lk === "content-encoding" || lk === "content-md5" || lk === "content-length" || lk === "transfer-encoding") continue;
    out[k] = h[k];
  }
  out["Content-Type"] = "application/json; charset=UTF-8";
  return out;
}

function rewriteGuide(bodyStr) {
  let root;
  try { root = JSON.parse(bodyStr); } catch (e) { return null; }
  if (root === null || typeof root !== "object" || Array.isArray(root)) return null;
  if (root.error_code !== undefined && String(root.error_code) !== "0") return null;

  const obj = (p, k) => (p[k] && typeof p[k] === "object" && !Array.isArray(p[k])) ? p[k] : (p[k] = {});
  const cfg = obj(root, "config");
  const pi = obj(cfg, "priviledge_info");
  const pl = obj(pi, "priviledge_list");
  const FAKE_ID = "9000000001";
  pl.not_consume_priviledge_list = [{
    id: FAKE_ID,
    object_id: FAKE_ID,
    object_type: 1,
    object_name: "极速下载券",
    object_endtime: 1893456000,
    object_starttime: 1796000000,
    status: 0,
    count: 10
  }];
  pi.priviledge_num = 10;
  const tray = obj(cfg, "tray_sub_tip");
  tray.priviledge_sub_tip = {
    content: "你有10个极速下载券待使用",
    content_ext: "你有10个<em>极速下载券</em>待使用（<em>2030-01-01 00:00之前有效</em>）"
  };
  return JSON.stringify(root);
}

function consumeBody() {
  return JSON.stringify({
    error_code: 0,
    error_msg: "",
    request_id: 0,
    sub_code: 0,
    speed_ret: {
      timestamp: Math.floor(Date.now() / 1000),
      duration: duration,
      token: randHex(32)
    }
  });
}

if (/\/rest\/2\.0\/membership\/product\?/.test(url) && hasParam("method", "strategyguideconfig") && hasParam("sid", "22")) {
  const out = rewriteGuide($response.body || "");
  if (out) {
    $done({ status: $response.status || 200, headers: fixHeaders($response.headers), body: out });
  } else {
    $done({});
  }
} else if (/\/rest\/2\.0\/membership\/priviledge\?/.test(url) && hasParam("method", "consume") && hasParam("type", "1")) {
  $done({ status: 200, headers: fixHeaders($response.headers), body: consumeBody() });
} else {
  $done({});
}
