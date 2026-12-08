// @bun
// ../node_modules/zod/v4/core/core.js
var _a;
function $constructor(name, initializer, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: new Set
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0;i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");

class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// ../node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}

// ../node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// ../node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// ../node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var _null = /^null$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// ../node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    var _a;
    (_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = new Set);
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// ../node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join(`
`));
  }
}

// ../node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 4,
  patch: 3
};

// ../node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error;
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error;
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error;
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error;
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _null;
  inst._zod.values = new Set([null]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input === null)
      return payload;
    payload.issues.push({
      expected: "null",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = new Set);
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values) {
      payload.value = {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[keyResult.value] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  if (def.values.length === 0) {
    throw new Error("Cannot create literal schema with no valid values");
  }
  const values = new Set(def.values);
  inst._zod.values = values;
  inst._zod.pattern = new RegExp(`^(${def.values.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values: def.values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === undefined && (result.issues.length || result.fallback)) {
    return { issues: [], value: undefined };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, undefined]) : undefined;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === undefined) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => {
        payload.value = result.value;
        if (result.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "innerType", () => {
    const d = def;
    if (!d._cachedInner)
      d._cachedInner = def.getter();
    return d._cachedInner;
  });
  defineLazy(inst._zod, "pattern", () => inst._zod.innerType?._zod?.pattern);
  defineLazy(inst._zod, "propValues", () => inst._zod.innerType?._zod?.propValues);
  defineLazy(inst._zod, "optin", () => inst._zod.innerType?._zod?.optin ?? undefined);
  defineLazy(inst._zod, "optout", () => inst._zod.innerType?._zod?.optout ?? undefined);
  inst._zod.parse = (payload, ctx) => {
    const inner = inst._zod.innerType;
    return inner._zod.run(payload, ctx);
  };
});
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// ../node_modules/zod/v4/core/registries.js
var _a2;
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");

class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// ../node_modules/zod/v4/core/api.js
function _string(Class, params) {
  return new Class({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _null2(Class, params) {
  return new Class({
    type: "null",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// ../node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? undefined
  };
}
function process(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    Object.assign(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        Object.assign(schema, refSchema);
      }
      Object.assign(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// ../node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time") {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json.type = "integer";
  else
    json.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var nullProcessor = (_schema, ctx, json, _params) => {
  if (ctx.target === "openapi-3.0") {
    json.type = "string";
    json.nullable = true;
    json.enum = [null];
  } else {
    json.type = "null";
  }
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var literalProcessor = (schema, ctx, json, _params) => {
  const def = schema._zod.def;
  const vals = [];
  for (const val of def.values) {
    if (val === undefined) {
      if (ctx.unrepresentable === "throw") {
        throw new Error("Literal `undefined` cannot be represented in JSON Schema");
      }
    } else if (typeof val === "bigint") {
      if (ctx.unrepresentable === "throw") {
        throw new Error("BigInt literals cannot be represented in JSON Schema");
      } else {
        vals.push(Number(val));
      }
    } else {
      vals.push(val);
    }
  }
  if (vals.length === 0) {} else if (vals.length === 1) {
    const val = vals[0];
    json.type = val === null ? "null" : typeof val;
    if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") {
      json.enum = [val];
    } else {
      json.const = val;
    }
  } else {
    if (vals.every((v) => typeof v === "number"))
      json.type = "number";
    if (vals.every((v) => typeof v === "string"))
      json.type = "string";
    if (vals.every((v) => typeof v === "boolean"))
      json.type = "boolean";
    if (vals.every((v) => v === null))
      json.type = "null";
    json.enum = vals;
  }
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = process(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  json.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json.properties[key] = process(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === undefined;
    } else {
      return v.optout === undefined;
    }
  }));
  if (requiredKeys.size > 0) {
    json.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = process(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = process(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
};
var recordProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  const keyType = def.keyType;
  const keyBag = keyType._zod.bag;
  const patterns = keyBag?.patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json.patternProperties = {};
    for (const pattern of patterns) {
      json.patternProperties[pattern.source] = valueSchema;
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json.propertyNames = process(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
    }
    json.additionalProperties = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  if (keyValues) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json.required = validKeyValues;
    }
  }
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var lazyProcessor = (schema, ctx, _json, params) => {
  const innerType = schema._zod.innerType;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
// ../node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// ../node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
    },
    addIssue: {
      value: (issue) => {
        inst.issues.push(issue);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    addIssues: {
      value: (issues) => {
        inst.issues.push(...issues);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// ../node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// ../node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap;
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = new Set;
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse3(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode(inst, data, params);
  inst.decode = (data, params) => decode(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(undefined).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullProcessor(inst, ctx, json, params);
});
function _null3(params) {
  return _null2(ZodNull, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: undefined });
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
  inst.values = new Set(def.values);
  Object.defineProperty(inst, "value", {
    get() {
      if (def.values.length > 1) {
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      }
      return def.values[0];
    }
  });
});
function literal(value, params) {
  return new ZodLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
  $ZodLazy.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => lazyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.getter();
});
function lazy(getter) {
  return new ZodLazy({
    type: "lazy",
    getter
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
function json(params) {
  const jsonSchema = lazy(() => {
    return union([string2(params), number2(), boolean2(), _null3(), array(jsonSchema), record(string2(), jsonSchema)]);
  });
  return jsonSchema;
}
// ../node_modules/@hatch/space-sdk/dist/server-contract.js
var PRIVILEGED_CONTRACT_BRAND = "@hatch/space-sdk/privileged-contract/v1";
function definePrivilegedContracts(specs) {
  const contracts = {};
  for (const [name, spec] of Object.entries(specs)) {
    contracts[name] = {
      __brand: PRIVILEGED_CONTRACT_BRAND,
      name,
      request: spec.request,
      response: spec.response,
      ...spec.capabilities !== undefined ? { capabilities: spec.capabilities } : {},
      ...spec.timeoutMs !== undefined ? { timeoutMs: spec.timeoutMs } : {}
    };
  }
  return contracts;
}
var ACTION_BRAND = "@hatch/space-sdk/action/v1";
var LEGACY_ACTION_BRAND = Symbol.for("@hatch/space-sdk/action");
function createDefineAction() {
  return function defineAction(spec) {
    return {
      __brand: ACTION_BRAND,
      request: spec.request,
      response: spec.response,
      ...spec.description !== undefined ? { description: spec.description } : {},
      ...spec.privileged !== undefined ? { privileged: spec.privileged } : {},
      handler: spec.handler
    };
  };
}
// ../node_modules/drizzle-orm/entity.js
var entityKind = Symbol.for("drizzle:entityKind");
var hasOwnEntityKind = Symbol.for("drizzle:hasOwnEntityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(`Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`);
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}

// ../node_modules/drizzle-orm/column.js
class Column {
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = undefined;
  generated = undefined;
  generatedIdentity = undefined;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  shouldDisableInsert() {
    return this.config.generated !== undefined && this.config.generated.type !== "byDefault";
  }
}

// ../node_modules/drizzle-orm/column-builder.js
class ColumnBuilder {
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: undefined,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: undefined,
      uniqueType: undefined,
      dataType,
      columnType,
      generated: undefined
    };
  }
  $type() {
    return this;
  }
  notNull() {
    this.config.notNull = true;
    return this;
  }
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $default = this.$defaultFn;
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $onUpdate = this.$onUpdateFn;
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  setName(name) {
    if (this.config.name !== "")
      return;
    this.config.name = name;
  }
}

// ../node_modules/drizzle-orm/table.utils.js
var TableName = Symbol.for("drizzle:Name");

// ../node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}

// ../node_modules/drizzle-orm/pg-core/columns/enum.js
var isPgEnumSym = Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}

// ../node_modules/drizzle-orm/subquery.js
class Subquery {
  static [entityKind] = "Subquery";
  constructor(sql, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
}

// ../node_modules/drizzle-orm/version.js
var version2 = "0.45.2";

// ../node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version2);
    }
    return iife((otel2, rawTracer2) => rawTracer2.startActiveSpan(name, (span) => {
      try {
        return fn(span);
      } catch (e) {
        span.setStatus({
          code: otel2.SpanStatusCode.ERROR,
          message: e instanceof Error ? e.message : "Unknown error"
        });
        throw e;
      } finally {
        span.end();
      }
    }), otel, rawTracer);
  }
};

// ../node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = Symbol.for("drizzle:ViewBaseConfig");

// ../node_modules/drizzle-orm/table.js
var Schema = Symbol.for("drizzle:Schema");
var Columns = Symbol.for("drizzle:Columns");
var ExtraConfigColumns = Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = Symbol.for("drizzle:OriginalName");
var BaseName = Symbol.for("drizzle:BaseName");
var IsAlias = Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = Symbol.for("drizzle:IsDrizzleTable");

class Table {
  static [entityKind] = "Table";
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  [TableName];
  [OriginalName];
  [Schema];
  [Columns];
  [ExtraConfigColumns];
  [BaseName];
  [IsAlias] = false;
  [IsDrizzleTable] = true;
  [ExtraConfigBuilder] = undefined;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
}

// ../node_modules/drizzle-orm/sql/sql.js
function isSQLWrapper(value) {
  return value !== null && value !== undefined && typeof value.getSQL === "function";
}
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}

class StringChunk {
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
}

class SQL {
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk of queryChunks) {
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        this.usedTables.push(schemaName === undefined ? chunk[Table.Symbol.Name] : schemaName + "." + chunk[Table.Symbol.Name]);
      }
    }
  }
  static [entityKind] = "SQL";
  decoder = noopDecoder;
  shouldInlineParams = false;
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk) => {
      if (is(chunk, StringChunk)) {
        return { sql: chunk.value.join(""), params: [] };
      }
      if (is(chunk, Name)) {
        return { sql: escapeName(chunk.value), params: [] };
      }
      if (chunk === undefined) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk.entries()) {
          result.push(p);
          if (i < chunk.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk, SQL)) {
        return this.buildQueryFromSourceParams(chunk.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk.shouldInlineParams
        });
      }
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        const tableName = chunk[Table.Symbol.Name];
        return {
          sql: schemaName === undefined || chunk[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk, Column)) {
        const columnName = casing.getColumnCasing(chunk);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk.table[Table.Symbol.Schema];
        return {
          sql: chunk.table[IsAlias] || schemaName === undefined ? escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk, View)) {
        const schemaName = chunk[ViewBaseConfig].schema;
        const viewName = chunk[ViewBaseConfig].name;
        return {
          sql: schemaName === undefined || chunk[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk, Param)) {
        if (is(chunk.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
        }
        const mappedValue = chunk.value === null ? null : chunk.encoder.mapToDriverValue(chunk.value);
        if (is(mappedValue, SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
      }
      if (is(chunk, SQL.Aliased) && chunk.fieldAlias !== undefined) {
        return { sql: escapeName(chunk.fieldAlias), params: [] };
      }
      if (is(chunk, Subquery)) {
        if (chunk._.isWith) {
          return { sql: escapeName(chunk._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk._.sql,
          new StringChunk(") "),
          new Name(chunk._.alias)
        ], config);
      }
      if (isPgEnum(chunk)) {
        if (chunk.schema) {
          return { sql: escapeName(chunk.schema) + "." + escapeName(chunk.enumName), params: [] };
        }
        return { sql: escapeName(chunk.enumName), params: [] };
      }
      if (isSQLWrapper(chunk)) {
        if (chunk.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk, { escapeString }) {
    if (chunk === null) {
      return "null";
    }
    if (typeof chunk === "number" || typeof chunk === "boolean") {
      return chunk.toString();
    }
    if (typeof chunk === "string") {
      return escapeString(chunk);
    }
    if (typeof chunk === "object") {
      const mappedValueAsString = chunk.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === undefined) {
      return this;
    }
    return new SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  if(condition) {
    return condition ? this : undefined;
  }
}

class Name {
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
var noopDecoder = {
  mapFromDriverValue: (value) => value
};
var noopEncoder = {
  mapToDriverValue: (value) => value
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};

class Param {
  constructor(value, encoder = noopEncoder) {
    this.value = value;
    this.encoder = encoder;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  sql2.fromList = fromList;
  function raw(str) {
    return new SQL([new StringChunk(str)]);
  }
  sql2.raw = raw;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0 && separator !== undefined) {
        result.push(separator);
      }
      result.push(chunk);
    }
    return new SQL(result);
  }
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  sql2.placeholder = placeholder2;
  function param2(value, encoder) {
    return new Param(value, encoder);
  }
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {

  class Aliased {
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));

class Placeholder {
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
}
var IsDrizzleView = Symbol.for("drizzle:IsDrizzleView");

class View {
  static [entityKind] = "View";
  [ViewBaseConfig];
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
}
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// ../node_modules/drizzle-orm/utils.js
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder;

// ../node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
var eq = (left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
};
function and(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" and ")),
    new StringChunk(")")
  ]);
}

// ../node_modules/drizzle-orm/sql/expressions/select.js
function desc(column) {
  return sql`${column} desc`;
}

// ../node_modules/@hatch/space-sdk/dist/saved_product_lists.js
var SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE = "saved_product_lists_owner_only";
var SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND = "@hatch/space-sdk/SavedProductListsUnavailableError/v1";

class SavedProductListsUnavailableError extends Error {
  __brand = SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  code = SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE;
  constructor(message = "Live saved products are available only to the Space owner", options) {
    super(message, options);
    this.name = "SavedProductListsUnavailableError";
  }
  static is(value) {
    if (value instanceof SavedProductListsUnavailableError)
      return true;
    return typeof value === "object" && value !== null && value.__brand === SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  }
}
var CHECKED_FIELDS = ["name", "price", "sale_price", "currency"];
function sameSave(a, b) {
  return a.product.citation_id !== undefined && a.product.citation_id === b.product.citation_id && a.product.url === b.product.url && a.savedAt !== null && a.savedAt === b.savedAt;
}
function mergeSavedProductListsCache(previous, next) {
  if (!previous)
    return next;
  return {
    lists: next.lists.map((list) => {
      const earlier = previous.lists.find((candidate) => candidate.list === list.list);
      if (!earlier)
        return list;
      return {
        ...list,
        items: list.items.map((item) => {
          if (item.product.type !== "catalog" || item.price !== "saved" && item.price !== "refreshing") {
            return item;
          }
          const checked = earlier.items.find((candidate) => (candidate.price === "current" || candidate.price === "cached") && sameSave(candidate, item));
          if (!checked)
            return item;
          const product = { ...item.product };
          for (const field of CHECKED_FIELDS) {
            if (checked.product[field] === undefined)
              delete product[field];
            else
              product[field] = checked.product[field];
          }
          return { ...item, product, price: "cached" };
        })
      };
    })
  };
}

// ../node_modules/@hatch/space-sdk/dist/saved_products_action.js
var MAX_LISTS = 20;
var MAX_LIST_NAME_BYTES = 256;
var CACHE_TABLE = "hatch_saved_products";
var IMAGE_KEY = /^saved-products\/[0-9a-f]{64}\.img$/;
var IMAGE_CONTENT_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
var MAX_COMMIT_ATTEMPTS = 5;
var displayMessage = string2().refine((message) => message.trim().length > 0);
var savedProductsMessagesSchema = object({
  currentPrice: displayMessage,
  lastCheckedPrice: displayMessage,
  savedPrice: displayMessage,
  snapshotNotice: displayMessage,
  unavailableNotice: displayMessage,
  ownerSharedCopyNotice: displayMessage
});
var ENGLISH_MESSAGES = {
  currentPrice: "Current price",
  lastCheckedPrice: "Last checked price",
  savedPrice: "Saved price",
  snapshotNotice: "These are the saved products from the owner's last visit; prices may have changed since.",
  unavailableNotice: "Saved products aren't available in this copy.",
  ownerSharedCopyNotice: "This is your shared copy. Open the original Space in Muse to see live saved products."
};
var SAVED_PRODUCTS_REQUEST_SCHEMA = object({}).strict();
var PRODUCT_SCHEMA = object({
  type: _enum(["catalog", "marketplace", "browser"]),
  url: string2(),
  name: string2(),
  image_url: string2().nullable().optional(),
  citation_id: string2().optional(),
  product_id: string2().optional(),
  provider: string2().optional(),
  retailer_name: string2().optional(),
  brand: string2().optional(),
  price: string2().optional(),
  sale_price: string2().optional(),
  currency: string2().optional()
}).catchall(json());
var SAVED_PRODUCTS_RESPONSE_SCHEMA = object({
  lists: array(object({
    list: string2(),
    missing: boolean2(),
    items: array(object({
      product: PRODUCT_SCHEMA,
      image: string2().nullable(),
      priceLabel: string2().nullable()
    }))
  })),
  snapshotAt: string2().nullable(),
  notice: string2().nullable()
});
function savedProductsActionFor() {
  const defineAction = createDefineAction();
  return function savedProductsAction(options) {
    const configured = options?.messages;
    const messages = configured === "en" ? ENGLISH_MESSAGES : authoredMessages(configured);
    const selection = selectionOf(options);
    return defineAction({
      request: SAVED_PRODUCTS_REQUEST_SCHEMA,
      response: SAVED_PRODUCTS_RESPONSE_SCHEMA,
      description: "Returns the owner's saved product lists for this page: live for the owner, and the owner's last saved copy for anyone else.",
      handler: (ctx) => readSavedProducts(ctx, selection, messages)
    });
  };
}
function authoredMessages(configured) {
  const result = savedProductsMessagesSchema.safeParse(configured);
  if (!result.success) {
    throw new TypeError(`savedProductsAction requires messages: "en" for an English Space or all six display messages in the Space's language`);
  }
  return result.data;
}
function selectionOf(options) {
  if (options.lists === undefined)
    return { key: "declared", lists: [] };
  const lists = [...options.lists];
  if (lists.length === 0 || lists.length > MAX_LISTS) {
    throw new TypeError("savedProductsAction takes 1 to 20 list names");
  }
  const encoder = new TextEncoder;
  for (const name of lists) {
    if (typeof name !== "string" || name.length === 0 || encoder.encode(name).length > MAX_LIST_NAME_BYTES) {
      throw new TypeError("savedProductsAction takes list names of 1 to 256 UTF-8 bytes");
    }
  }
  if (new Set(lists).size !== lists.length) {
    throw new TypeError("savedProductsAction takes unique list names");
  }
  return { key: `lists:${JSON.stringify(lists)}`, lists };
}
async function readSavedProducts(ctx, selection, messages) {
  const startedMs = Date.now();
  let live;
  try {
    live = await ctx.tool.saved_product_lists(selection.lists);
  } catch (error) {
    if (!SavedProductListsUnavailableError.is(error))
      throw error;
    return savedCopy(ctx, selection, messages);
  }
  const lists = await commitLiveRead(ctx, selection, live, startedMs);
  return {
    lists: await publicLists(ctx, lists, { live: true, messages }),
    snapshotAt: null,
    notice: null
  };
}
async function savedCopy(ctx, selection, messages) {
  const ownerCopy = ctx.viewer?.source === "cloudflare" && ctx.viewer.isOwner === true;
  const unavailable = { lists: [], snapshotAt: null, notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.unavailableNotice };
  const declared = ctx.savedProductLists;
  const names = selection.lists.length === 0 ? declared : selection.lists;
  if (declared === undefined || names === undefined || names.some((name) => !declared.includes(name))) {
    return unavailable;
  }
  const db = ctx.db();
  const row = await cacheTableExists(db) ? await readRow(db, selection) : null;
  if (row === null)
    return unavailable;
  const saved = new Map(row.lists.lists.map((list) => [list.list, list]));
  const lists = names.flatMap((name) => saved.get(name) ?? []);
  if (lists.length === 0)
    return unavailable;
  return {
    lists: await publicLists(ctx, { lists }, { live: false, messages }),
    snapshotAt: row.readAt,
    notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.snapshotNotice
  };
}
async function commitLiveRead(ctx, selection, live, startedMs) {
  const db = ctx.db();
  await db.run(sql`CREATE TABLE IF NOT EXISTS hatch_saved_products (
      selection TEXT PRIMARY KEY NOT NULL,
      revision INTEGER NOT NULL,
      started_ms INTEGER NOT NULL,
      read_at TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      lists TEXT NOT NULL
    )`);
  const readAt = new Date().toISOString();
  const fresh = withoutPhotoUrls(live);
  for (let attempt = 0;attempt < MAX_COMMIT_ATTEMPTS; attempt += 1) {
    const row = await readRow(db, selection);
    if (row !== null && row.startedMs > startedMs)
      return row.lists;
    const merged = mergeSavedProductListsCache(row?.lists, fresh);
    const fingerprint = await fingerprintOf(merged);
    const body = JSON.stringify(merged);
    const committed = row === null ? await db.all(sql`INSERT INTO hatch_saved_products (selection, revision, started_ms, read_at, fingerprint, lists)
              VALUES (${selection.key}, 1, ${startedMs}, ${readAt}, ${fingerprint}, ${body})
              ON CONFLICT(selection) DO NOTHING RETURNING revision`) : await db.all(sql`UPDATE hatch_saved_products
              SET revision = revision + 1, started_ms = ${startedMs}, read_at = ${readAt},
                fingerprint = ${fingerprint}, lists = ${body}
              WHERE selection = ${selection.key} AND revision = ${row.revision} RETURNING revision`);
    if (committed.length === 0)
      continue;
    if (row?.fingerprint !== fingerprint)
      ctx.invalidateQueries();
    return merged;
  }
  throw new Error("the saved products cache kept changing during this read; try again");
}
async function cacheTableExists(db) {
  const rows = await db.all(sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ${CACHE_TABLE}`);
  return rows.length > 0;
}
var STORED_ITEM = object({
  product: PRODUCT_SCHEMA,
  image: _null3(),
  imageKey: string2().regex(IMAGE_KEY).nullable(),
  imageVersion: string2().min(1).nullable(),
  savedAt: string2().nullable(),
  price: _enum(["current", "saved", "refreshing", "cached"])
});
var STORED_LISTS = object({
  lists: array(object({ list: string2(), missing: boolean2(), items: array(STORED_ITEM) }))
});
var STORED_ROW = object({
  revision: number2().int(),
  started_ms: number2().int(),
  read_at: string2(),
  fingerprint: string2(),
  lists: string2()
});
async function readRow(db, selection) {
  const rows = await db.all(sql`SELECT revision, started_ms, read_at, fingerprint, lists FROM hatch_saved_products
      WHERE selection = ${selection.key}`);
  if (rows.length === 0)
    return null;
  const row = STORED_ROW.safeParse(rows[0]);
  let lists;
  try {
    lists = row.success ? JSON.parse(row.data.lists) : undefined;
  } catch {
    lists = undefined;
  }
  const parsed = STORED_LISTS.safeParse(lists);
  if (!row.success || !parsed.success) {
    throw new Error("the saved products cache in this Space's database is unreadable");
  }
  return {
    revision: row.data.revision,
    startedMs: row.data.started_ms,
    readAt: row.data.read_at,
    fingerprint: row.data.fingerprint,
    lists: parsed.data
  };
}
function withoutPhotoUrls(lists) {
  return {
    lists: lists.lists.map((list) => ({
      ...list,
      items: list.items.map((item) => ({ ...item, image: null }))
    }))
  };
}
async function fingerprintOf(lists) {
  const shown = lists.lists.map((list) => ({
    list: list.list,
    missing: list.missing,
    items: list.items.map((item) => {
      const { image_url: _expiring, ...product } = item.product;
      return {
        product,
        imageKey: item.imageKey,
        imageVersion: item.imageVersion,
        savedAt: item.savedAt,
        price: item.price === "current" || item.price === "cached" ? "checked" : "saved"
      };
    })
  }));
  const bytes = new TextEncoder().encode(canonicalJson(shown));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function canonicalJson(value) {
  if (Array.isArray(value))
    return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).filter(([, field]) => field !== undefined).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    return `{${entries.map(([key, field]) => `${JSON.stringify(key)}:${canonicalJson(field)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
async function publicLists(ctx, lists, { live, messages }) {
  const photos = new Map;
  const photo = (item) => {
    const { imageKey: key, imageVersion: version } = item;
    if (key === null || version === null)
      return Promise.resolve(null);
    const cacheKey = `${key}
${version}`;
    let url = photos.get(cacheKey);
    if (url === undefined) {
      url = live ? versionedUrl(ctx, key, version) : storedPhotoUrl(ctx, key);
      photos.set(cacheKey, url);
    }
    return url;
  };
  return Promise.all(lists.lists.map(async (list) => ({
    list: list.list,
    missing: list.missing,
    items: await Promise.all(list.items.map(async (item) => ({
      product: item.product,
      image: await photo(item),
      priceLabel: priceLabel(item, live, messages)
    })))
  })));
}
async function storedPhotoUrl(ctx, key) {
  const stored = await ctx.blobs.head(key);
  if (stored === null || stored.key !== key || !IMAGE_CONTENT_TYPES.has(stored.contentType) || stored.size <= 0 || stored.etag.length === 0) {
    return null;
  }
  return versionedUrl(ctx, key, stored.etag);
}
async function versionedUrl(ctx, key, version) {
  const url = await ctx.blobs.getUrl(key);
  const hash = url.indexOf("#");
  const [base, fragment] = hash === -1 ? [url, ""] : [url.slice(0, hash), url.slice(hash)];
  return `${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}${fragment}`;
}
function priceLabel(item, live, messages) {
  const { price, sale_price: sale } = item.product;
  if (!price && !sale)
    return null;
  switch (item.price) {
    case "current":
      return live ? messages.currentPrice : messages.lastCheckedPrice;
    case "cached":
      return messages.lastCheckedPrice;
    case "saved":
    case "refreshing":
      return messages.savedPrice;
  }
}

// ../node_modules/@hatch/space-sdk/dist/index.js
var defineAction = createDefineAction();
var savedProductsAction = savedProductsActionFor();

// ../node_modules/drizzle-orm/sqlite-core/foreign-keys.js
class ForeignKeyBuilder {
  static [entityKind] = "SQLiteForeignKeyBuilder";
  reference;
  _onUpdate;
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  build(table) {
    return new ForeignKey(table, this);
  }
}

class ForeignKey {
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
}

// ../node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}

// ../node_modules/drizzle-orm/sqlite-core/columns/common.js
class SQLiteColumnBuilder extends ColumnBuilder {
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref, actions = {}) {
    this.foreignKeyConfigs.push({ ref, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref, actions }) => {
      return ((ref2, actions2) => {
        const builder = new ForeignKeyBuilder(() => {
          const foreignColumn = ref2();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref, actions);
    });
  }
}

class SQLiteColumn extends Column {
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
}

// ../node_modules/drizzle-orm/sqlite-core/columns/blob.js
class SQLiteBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
}

class SQLiteBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
}

class SQLiteBlobJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  build(table) {
    return new SQLiteBlobJson(table, this.config);
  }
}

class SQLiteBlobJson extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
}

class SQLiteBlobBufferBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
}

class SQLiteBlobBuffer extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
}
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/custom.js
class SQLiteCustomColumnBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  build(table) {
    return new SQLiteCustomColumn(table, this.config);
  }
}

class SQLiteCustomColumn extends SQLiteColumn {
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
}
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(name, config, customTypeParams);
  };
}

// ../node_modules/drizzle-orm/sqlite-core/columns/integer.js
class SQLiteBaseIntegerBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
}

class SQLiteBaseInteger extends SQLiteColumn {
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
}

class SQLiteIntegerBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(table, this.config);
  }
}

class SQLiteInteger extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteInteger";
}

class SQLiteTimestampBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(table, this.config);
  }
}

class SQLiteTimestamp extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1000);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1000);
    }
    return unix;
  }
}

class SQLiteBooleanBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(table, this.config);
  }
}

class SQLiteBoolean extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
}
function integer2(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/numeric.js
class SQLiteNumericBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  build(table) {
    return new SQLiteNumeric(table, this.config);
  }
}

class SQLiteNumeric extends SQLiteColumn {
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string")
      return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericNumberBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  build(table) {
    return new SQLiteNumericNumber(table, this.config);
  }
}

class SQLiteNumericNumber extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number")
      return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  build(table) {
    return new SQLiteNumericBigInt(table, this.config);
  }
}

class SQLiteNumericBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/real.js
class SQLiteRealBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  build(table) {
    return new SQLiteReal(table, this.config);
  }
}

class SQLiteReal extends SQLiteColumn {
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
}
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}

// ../node_modules/drizzle-orm/sqlite-core/columns/text.js
class SQLiteTextBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  build(table) {
    return new SQLiteText(table, this.config);
  }
}

class SQLiteText extends SQLiteColumn {
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
}

class SQLiteTextJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  build(table) {
    return new SQLiteTextJson(table, this.config);
  }
}

class SQLiteTextJson extends SQLiteColumn {
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
}
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer: integer2,
    numeric,
    real,
    text
  };
}

// ../node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys = Symbol.for("drizzle:SQLiteInlineForeignKeys");

class SQLiteTable extends Table {
  static [entityKind] = "SQLiteTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys
  });
  [Table.Symbol.Columns];
  [InlineForeignKeys] = [];
  [Table.Symbol.ExtraConfigBuilder] = undefined;
}
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
    const colBuilder = colBuilderBase;
    colBuilder.setName(name2);
    const column = colBuilder.build(rawTable);
    rawTable[InlineForeignKeys].push(...colBuilder.buildForeignKeys(column, rawTable));
    return [name2, column];
  }));
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
var sqliteTable = (name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
};

// src/schema.ts
var settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull()
});
var subscriptions = sqliteTable("subscriptions", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  whatsapp: text("whatsapp").notNull(),
  paymentMethod: text("payment_method"),
  priceIdr: integer2("price_idr").notNull(),
  status: text("status", { enum: ["pending", "active"] }).notNull().default("pending"),
  startsAt: integer2("starts_at", { mode: "timestamp_ms" }),
  expiresAt: integer2("expires_at", { mode: "timestamp_ms" }),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var memberSessions = sqliteTable("member_sessions", {
  token: text("token").primaryKey(),
  whatsapp: text("whatsapp").notNull(),
  name: text("name").notNull(),
  createdAt: integer2("created_at").notNull()
});
var favorites = sqliteTable("favorites", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  provider: text("provider").notNull(),
  dramaId: text("drama_id").notNull(),
  title: text("title").notNull(),
  cover: text("cover"),
  rating: real("rating"),
  episodes: integer2("episodes"),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var catalogCache = sqliteTable("catalog_cache", {
  key: text("key").primaryKey(),
  payload: text("payload").notNull(),
  updatedAt: integer2("updated_at").notNull()
});
var history = sqliteTable("history", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  provider: text("provider").notNull(),
  dramaId: text("drama_id").notNull(),
  title: text("title").notNull(),
  cover: text("cover"),
  episode: integer2("episode").notNull(),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});

// .generated/privileged.contract.ts
var Privileged = definePrivilegedContracts({
  mediaJobStart: {
    request: object({}),
    response: object({ jobId: string2() }),
    timeoutMs: 60000
  },
  mediaJobAppend: {
    request: object({ jobId: string2().regex(/^[a-f0-9-]{36}$/), chunkBase64: string2() }),
    response: object({ received: number2() }),
    timeoutMs: 60000
  },
  mediaJobProcessStart: {
    request: object({
      jobId: string2().regex(/^[a-f0-9-]{36}$/),
      keyHex: string2().nullable(),
      expectedBytes: number2().int().min(1)
    }),
    response: object({
      state: _enum(["done", "running"]),
      videoCodec: string2(),
      decrypted: boolean2(),
      transcoded: boolean2(),
      outputBytes: number2()
    }),
    timeoutMs: 60000
  },
  mediaJobPlaylistStart: {
    request: object({
      jobId: string2().regex(/^[a-f0-9-]{36}$/),
      playlistUrl: string2().min(1).max(3000)
    }),
    response: object({
      state: literal("running")
    }),
    timeoutMs: 60000
  },
  mediaJobFinalizeCopy: {
    request: object({ jobId: string2().regex(/^[a-f0-9-]{36}$/) }),
    response: object({ outputBytes: number2() }),
    timeoutMs: 60000
  },
  mediaJobStatus: {
    request: object({
      jobId: string2().regex(/^[a-f0-9-]{36}$/)
    }),
    response: object({
      state: _enum(["done", "running", "error", "missing"]),
      outputBytes: number2(),
      message: string2().nullable()
    }),
    timeoutMs: 60000
  },
  mediaJobRead: {
    request: object({
      jobId: string2().regex(/^[a-f0-9-]{36}$/),
      offset: number2().int().min(0),
      length: number2().int().min(1).max(3 * 1024 * 1024)
    }),
    response: object({ chunkBase64: string2(), eof: boolean2() }),
    timeoutMs: 60000
  },
  mediaJobFinish: {
    request: object({ jobId: string2().regex(/^[a-f0-9-]{36}$/) }),
    response: object({ ok: literal(true) }),
    timeoutMs: 60000
  }
});

// src/actions.ts
var STATUS_BASE = "https://api.dramabuzz.sbs";
var SUBSCRIPTION_PRICE_IDR = 35000;
var SUBSCRIPTION_DAYS = 30;
var FREE_PREVIEW_EPISODES = 2;
var BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
var dramaItem = object({
  id: string2(),
  provider: string2(),
  title: string2(),
  cover: string2().nullable(),
  rating: number2().nullable(),
  episodes: number2().nullable(),
  genre: string2().nullable(),
  language: string2().nullable()
});
var catalogStatus = _enum(["ok", "not_connected", "api_error"]);
var listPayload = object({
  status: catalogStatus,
  message: string2().nullable(),
  items: array(dramaItem),
  hasMore: boolean2()
});
var listResponse = listPayload.extend({
  stale: boolean2(),
  cachedAt: number2().nullable()
});
var homePayload = object({
  status: catalogStatus,
  message: string2().nullable(),
  sections: array(object({ title: string2(), items: array(dramaItem) }))
});
var homeResponse = homePayload.extend({
  stale: boolean2(),
  cachedAt: number2().nullable()
});
var browsePayload = object({
  status: catalogStatus,
  message: string2().nullable(),
  items: array(dramaItem),
  hasMore: boolean2(),
  totalCount: number2().nullable()
});
var browseResponse = browsePayload.extend({
  stale: boolean2(),
  cachedAt: number2().nullable()
});
var categoriesPayload = object({
  status: catalogStatus,
  message: string2().nullable(),
  categories: array(object({ name: string2(), count: number2().nullable() }))
});
var categoriesResponse = categoriesPayload.extend({
  stale: boolean2(),
  cachedAt: number2().nullable()
});
var searchGroup = object({
  provider: string2(),
  name: string2(),
  status: catalogStatus,
  message: string2().nullable(),
  items: array(dramaItem)
});
var searchAllPayload = object({
  status: catalogStatus,
  message: string2().nullable(),
  totalResults: number2(),
  groups: array(searchGroup)
});
var searchAllResponse = searchAllPayload.extend({
  stale: boolean2(),
  cachedAt: number2().nullable()
});
var themedPayload = object({
  status: catalogStatus,
  message: string2().nullable(),
  collections: array(object({
    key: string2(),
    title: string2(),
    items: array(dramaItem)
  }))
});
var themedResponse = themedPayload.extend({
  stale: boolean2(),
  cachedAt: number2().nullable()
});
var recommendationsPayload = object({
  status: catalogStatus,
  message: string2().nullable(),
  items: array(dramaItem),
  basedOn: array(string2())
});
var recommendationsResponse = recommendationsPayload.extend({
  stale: boolean2(),
  cachedAt: number2().nullable()
});
var alternateProvider = object({
  provider: string2(),
  name: string2(),
  dramaId: string2(),
  title: string2(),
  cover: string2().nullable(),
  episodes: number2().nullable()
});
var directoryCache = null;
var DIRECTORY_TTL_MS = 15 * 60 * 1000;
async function getApiKey(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, "dracin_api_key")).limit(1);
  const value = rows[0]?.value.replace(/\s+/g, "");
  return value ? value : null;
}
var NOT_CONNECTED_MESSAGE = "Katalog drama belum tersedia saat ini. Coba lagi sebentar lagi.";
function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function toNumber(value) {
  if (typeof value === "number")
    return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}
function firstString(rec, keys) {
  for (const key of keys) {
    const v = rec[key];
    if (typeof v === "string" && v !== "")
      return v;
    if (typeof v === "number")
      return String(v);
  }
  return null;
}
async function fetchDirectory(ctx, opts = {}) {
  if (!opts.fresh && directoryCache && Date.now() - directoryCache.at < DIRECTORY_TTL_MS) {
    return { ok: true, providers: directoryCache.providers, stale: false };
  }
  const staleFallback = () => !opts.fresh && directoryCache ? { ok: true, providers: directoryCache.providers, stale: true } : null;
  const apiKey = await getApiKey(ctx);
  if (!apiKey) {
    return { ok: false, kind: "not_connected", message: NOT_CONNECTED_MESSAGE };
  }
  let res = null;
  for (let attempt = 0;attempt < 2 && !res; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
    try {
      const attemptRes = await fetch(`${STATUS_BASE}/api/status?key=${encodeURIComponent(apiKey)}`, {
        headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
        signal: AbortSignal.timeout(20000)
      });
      if (attemptRes.status >= 500 && attempt === 0) {
        await attemptRes.text().catch(() => "");
        continue;
      }
      res = attemptRes;
    } catch {}
  }
  if (!res) {
    const stale = staleFallback();
    if (stale)
      return stale;
    return {
      ok: false,
      kind: "api_error",
      message: "Tidak bisa menghubungi server DramaBuzz untuk memuat daftar provider."
    };
  }
  let data;
  try {
    data = JSON.parse(await res.text());
  } catch {
    const stale = staleFallback();
    if (stale)
      return stale;
    return {
      ok: false,
      kind: "api_error",
      message: `DramaBuzz membalas HTTP ${res.status} dengan format yang tidak dikenali.`
    };
  }
  const rec = asRecord(data);
  if (!res.ok || !rec || rec.success !== true) {
    return {
      ok: false,
      kind: "api_error",
      message: "Katalog drama belum tersedia saat ini. Coba lagi sebentar lagi."
    };
  }
  const platforms = Array.isArray(rec.platforms) ? rec.platforms : [];
  const providers = [];
  for (const raw of platforms) {
    const p = asRecord(raw);
    if (!p || p.id == null)
      continue;
    const slug = String(p.id).toLowerCase();
    let host = null;
    if (typeof p.api === "string" && p.api.startsWith("http")) {
      try {
        host = new URL(p.api).origin;
      } catch {
        host = null;
      }
    }
    providers.push({
      slug,
      name: p.name != null ? String(p.name) : slug,
      status: p.status != null ? String(p.status) : "unknown",
      host
    });
  }
  directoryCache = { at: Date.now(), providers };
  return { ok: true, providers, stale: false };
}
async function resolveProvider(ctx, slug) {
  const dir = await fetchDirectory(ctx);
  if (dir.ok) {
    const found = dir.providers.find((p) => p.slug === slug);
    if (found)
      return found;
  }
  return {
    slug,
    name: slug,
    status: "active",
    host: `https://${slug}.goodbos.online`
  };
}
var CATALOG_ONLY_PROVIDERS = new Set([]);
var BROKEN_PROVIDERS = new Set([
  "velolo",
  "topdrama",
  "zebrashort",
  "saros",
  "muse"
]);
var PROVIDER_TOTAL_TITLES = {
  cubetv: { total: 330, approx: false },
  dotdrama: { total: 237, approx: false },
  dramabite: { total: 136, approx: false },
  dramabox: { total: 1732, approx: false },
  dramawave: { total: 60, approx: false },
  flareflow: { total: 634, approx: false },
  flextv: { total: 669, approx: false },
  flickreels: { total: 1663, approx: false },
  freereels: { total: 25, approx: true },
  fundrama: { total: 237, approx: false },
  goodshort: { total: 300, approx: false },
  happyshort: { total: 513, approx: false },
  melolo: { total: 160, approx: false },
  microdrama: { total: 237, approx: false },
  moboreels: { total: 100, approx: false },
  netshort: { total: 3567, approx: false },
  pinedrama: { total: 2412, approx: false },
  rapidtv: { total: 239, approx: false },
  raptdrama: { total: 40, approx: false },
  reelbuzz: { total: 516, approx: false },
  reelife: { total: 392, approx: false },
  reelshort: { total: 356, approx: false },
  serialplus: { total: 40, approx: false },
  shortmax: { total: 104, approx: false },
  shortswave: { total: 90, approx: false },
  stardusttv: { total: 281, approx: false },
  starshort: { total: 26, approx: false },
  storyreel: { total: 191, approx: false },
  vibeshort: { total: 191, approx: false },
  vigloo: { total: 586, approx: false }
};
var CAPABILITY_ORDER = {
  playable: 0,
  catalog: 1,
  broken: 2,
  maintenance: 3,
  coming: 4
};
function providerCapability(info) {
  if (info.slug === "idrama")
    return "playable";
  if (info.status === "coming")
    return "coming";
  if (info.status !== "active" && info.status !== "unknown") {
    return "maintenance";
  }
  if (CATALOG_ONLY_PROVIDERS.has(info.slug))
    return "catalog";
  if (BROKEN_PROVIDERS.has(info.slug))
    return "broken";
  return "playable";
}
function inactiveMessage(info) {
  if (info.slug === "idrama")
    return null;
  if (info.status === "active" || info.status === "unknown")
    return null;
  if (info.status === "coming") {
    return `Provider ${info.name} belum diluncurkan di DramaBuzz (status: segera hadir), jadi katalognya belum bisa dibuka.`;
  }
  return `Provider ${info.name} sedang ${info.status} di DramaBuzz, jadi katalognya sementara tidak bisa dibuka. Coba provider lain yang aktif.`;
}
var DEFAULT_TIMEOUT_MS = 20000;
async function buzzFetch(ctx, base, path, auth, opts = {}) {
  const apiKey = await getApiKey(ctx);
  if (!apiKey) {
    return { ok: false, kind: "not_connected", message: NOT_CONNECTED_MESSAGE };
  }
  const sep = path.includes("?") ? "&" : "?";
  const url = auth === "xtoken" || auth === "bearer" ? `${base}${path}` : auth === "keyparam" ? `${base}${path}${sep}key=${encodeURIComponent(apiKey)}` : `${base}${path}${sep}code=${encodeURIComponent(apiKey)}`;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = opts.maxRetries ?? 1;
  let lastTimeout = false;
  for (let attempt = 0;attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt === 1 ? 800 : 2000));
    }
    let res;
    try {
      res = await fetch(url, {
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "application/json",
          ...auth === "bearer" ? { Authorization: `Bearer ${apiKey}` } : auth !== "code" && auth !== "keyparam" ? { "x-token": apiKey } : {}
        },
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (e) {
      lastTimeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      if (attempt < maxRetries)
        continue;
      return {
        ok: false,
        kind: "api_error",
        message: lastTimeout ? "Server provider tidak merespons (timeout) setelah beberapa kali percobaan. Coba lagi sebentar, atau pilih provider lain." : "Tidak bisa menghubungi server provider DramaBuzz. Periksa koneksi lalu coba lagi.",
        timeout: lastTimeout
      };
    }
    if ((res.status >= 500 || res.status === 429) && attempt < maxRetries) {
      await res.text().catch(() => "");
      continue;
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return {
        ok: false,
        kind: "api_error",
        message: text.trim() === "404 page not found" || res.status === 404 ? `Provider membalas HTTP 404 \u2014 endpoint katalog tidak ditemukan di server provider ini.` : `Provider membalas HTTP ${res.status} dengan format yang tidak dikenali.`
      };
    }
    const rec = asRecord(data);
    if (rec && typeof rec.code === "number" && rec.code !== 0 && rec.code !== 200 && rec.data == null && rec.id == null && rec.name == null && rec.title == null && rec.bookId == null && typeof rec.error !== "string") {
      const msg = typeof rec.msg === "string" ? rec.msg : typeof rec.message === "string" ? rec.message : `Provider membalas kode ${rec.code}.`;
      return { ok: false, kind: "api_error", message: msg };
    }
    if (!res.ok || rec && typeof rec.error === "string") {
      const msg = rec && typeof rec.error === "string" ? rec.error : rec && typeof rec.message === "string" ? rec.message : `Provider membalas HTTP ${res.status}.`;
      const tokenGated = /^(zebrashort|sarostv|muse)\./.test(new URL(base).hostname) && (res.status === 401 || /invalid or expired token/i.test(msg));
      return {
        ok: false,
        kind: "api_error",
        message: tokenGated ? "Kunci akses DramaBuzz ditolak oleh provider ini \u2014 provider ini memakai kunci aksesnya sendiri di luar DramaBuzz, jadi katalognya belum bisa dibuka dari situs ini." : msg
      };
    }
    return { ok: true, data };
  }
  return {
    ok: false,
    kind: "api_error",
    message: "Tidak bisa menghubungi server provider DramaBuzz. Periksa koneksi lalu coba lagi.",
    timeout: lastTimeout
  };
}
function deepItems(value, depth = 0) {
  if (Array.isArray(value)) {
    const out = [];
    for (const el of value) {
      const rec = asRecord(el);
      if (rec && Array.isArray(rec.items) && rec.bookId == null && rec.id == null && rec.playlet_id == null && rec.shortPlayId == null) {
        out.push(...rec.items);
      } else {
        out.push(el);
      }
    }
    return out;
  }
  const rec = asRecord(value);
  if (!rec || depth > 4)
    return [];
  for (const key of [
    "data",
    "results",
    "items",
    "list",
    "records",
    "dramas",
    "episodes",
    "collections",
    "rows",
    "videos",
    "chapterList",
    "seriesList",
    "episodeList",
    "episode_list",
    "searchResult",
    "contentInfos",
    "searchCodeSearchResult",
    "shortPlayEpisodeList",
    "books",
    "popular"
  ]) {
    if (rec[key] != null) {
      const found = deepItems(rec[key], depth + 1);
      if (found.length > 0)
        return found;
    }
  }
  for (const v of Object.values(rec)) {
    if (Array.isArray(v)) {
      if (v.length > 0 && v.some((el) => asRecord(el) != null))
        return v;
    }
  }
  for (const v of Object.values(rec)) {
    if (asRecord(v)) {
      const found = deepItems(v, depth + 1);
      if (found.length > 0)
        return found;
    }
  }
  return [];
}
function stripTags(value) {
  return value.replace(/<[^>]+>/g, "").trim();
}
function tagsToGenre(tags) {
  if (typeof tags === "string") {
    const clean = stripTags(tags).replace(/^\[/, "").replace(/\]$/, "").split(",").map((s) => s.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean).join(", ");
    return clean !== "" ? clean : null;
  }
  if (!Array.isArray(tags) || tags.length === 0)
    return null;
  const names = tags.map((t) => {
    if (typeof t === "string")
      return t;
    const rec = asRecord(t);
    return rec?.tagName != null ? String(rec.tagName) : rec?.tagEnName != null ? String(rec.tagEnName) : rec?.labelName != null ? String(rec.labelName) : rec?.tag_local != null ? String(rec.tag_local) : rec?.name != null ? String(rec.name) : null;
  }).filter((n) => n != null && n !== "");
  return names.length > 0 ? names.join(", ") : null;
}
function anyItemToDrama(raw, provider) {
  let rec = asRecord(raw);
  if (!rec)
    return null;
  const series = asRecord(rec.series);
  if (series)
    rec = series;
  const preferCode = provider === "storyreel" || provider === "vibeshort";
  const id = preferCode ? firstString(rec, ["code"]) ?? firstString(rec, ["bookId", "collection_id", "id"]) : firstString(rec, [
    "bookId",
    "collection_id",
    "id",
    "playlet_id",
    "shortPlayId",
    "dramaId",
    "series_id",
    "drama_id",
    "seriesId",
    "contentId",
    "videoid",
    "cid",
    "vid",
    "key",
    "dshame",
    "dcup",
    "dbunch"
  ]);
  const title = firstString(rec, [
    "bookName",
    ...provider === "happyshort" ? ["video_name"] : [],
    "name",
    "title",
    "shortPlayName",
    "short_play_name",
    "series_name",
    "seriesName",
    "videoName",
    "contentName",
    "nsin",
    "nseri",
    "nfreed"
  ]);
  if (id == null || title == null)
    return null;
  return {
    id,
    provider,
    title: stripTags(title),
    cover: firstString(rec, [
      "coverWap",
      "cover",
      "shortPlayCover",
      "poster",
      "image",
      "thumbnail",
      "pic",
      "cover_url",
      "coverUrl",
      "thumbnailUrl",
      "contentCoverUrl",
      "picUrl",
      "big_cover",
      "ptear",
      "pday",
      "puse"
    ]),
    rating: toNumber(rec.rating) ?? toNumber(rec.score),
    episodes: toNumber(rec.chapterCount) ?? toNumber(rec.chapters) ?? toNumber(rec.episodes) ?? toNumber(rec.episode_count) ?? toNumber(rec.totalEpisode) ?? toNumber(rec.episodeCount) ?? toNumber(rec.total_episodes) ?? toNumber(rec.total_episode) ?? toNumber(rec.totalEpisodeNum) ?? toNumber(rec.totalEps) ?? toNumber(rec.episode_num) ?? toNumber(rec.episode_total) ?? toNumber(rec.chapterNum) ?? toNumber(rec.chapterNumber) ?? toNumber(rec.current_count) ?? toNumber(rec.upload_num) ?? toNumber(rec.eshe) ?? toNumber(rec.ewood) ?? toNumber(rec.ecur),
    genre: (() => {
      const g = tagsToGenre(rec.tags) ?? tagsToGenre(rec.series_tag) ?? tagsToGenre(rec.labelArray) ?? tagsToGenre(rec.tagInfo) ?? tagsToGenre(rec.content_tags) ?? tagsToGenre(rec.types) ?? tagsToGenre(rec.genres) ?? tagsToGenre(rec.labelResponseList) ?? tagsToGenre(rec.category_tag) ?? tagsToGenre(rec.content_tag) ?? (typeof rec.labelNames === "string" ? rec.labelNames : null) ?? (typeof rec.genre === "string" ? rec.genre : null) ?? (typeof rec.category === "string" ? rec.category : null);
      return g ? stripTags(g) : null;
    })(),
    language: null
  };
}
function toDramaList(raw, provider) {
  const seen = new Set;
  const out = [];
  for (const item of deepItems(raw)) {
    const drama = anyItemToDrama(item, provider);
    if (drama && !seen.has(drama.id)) {
      seen.add(drama.id);
      out.push(drama);
    }
  }
  return out;
}
function extractStream(rec) {
  const qualities = [];
  const directKeys = [
    ["videoUrl540", "540"],
    ["videoUrl720", "720"],
    ["videoUrl1080", "1080"],
    ["540p_mp4", "540"],
    ["720p_mp4", "720"],
    ["1080p_mp4", "1080"]
  ];
  for (const [key, label] of directKeys) {
    if (typeof rec[key] === "string")
      qualities.push(label);
  }
  const pick = (keys) => {
    for (const key of keys) {
      if (typeof rec[key] === "string" && rec[key] !== "") {
        return rec[key];
      }
    }
    return null;
  };
  if (Array.isArray(rec.qualityList)) {
    for (const e of rec.qualityList) {
      const entry = asRecord(e);
      if (entry && typeof entry.label === "string") {
        qualities.push(entry.label.replace("p", ""));
      }
    }
  }
  let url = pick([
    "best_url",
    "videoUrl720",
    "videoUrl",
    "videoUrl1080",
    "videoUrl540",
    "720p_mp4",
    "1080p_mp4",
    "540p_mp4",
    "cdn",
    "m3u8_path",
    "url",
    "playUrl",
    "streamUrl",
    "video_hd",
    "video_url",
    "mediaUrl",
    "m3u8",
    "hls_url",
    "external_audio_h264_m3u8",
    "playURL",
    "proxyURL",
    "cdn_url"
  ]);
  if (!url && Array.isArray(rec.qualityList)) {
    const entries = rec.qualityList.map((e) => asRecord(e)).filter((e) => e != null);
    for (const e of entries) {
      if (typeof e.label === "string") {
        qualities.push(e.label.replace("p", ""));
      }
    }
    const preferred = entries.find((e) => e.label === "720p") ?? entries[0];
    if (preferred && typeof preferred.url === "string") {
      url = preferred.url;
    }
  }
  if (!url && asRecord(rec.qualities)) {
    const qmap = asRecord(rec.qualities);
    if (qmap) {
      for (const k of Object.keys(qmap))
        qualities.push(k.replace("p", ""));
      const preferred = typeof qmap["720p"] === "string" ? qmap["720p"] : Object.values(qmap).find((v) => typeof v === "string");
      if (typeof preferred === "string")
        url = preferred;
    }
  }
  if (!url && Array.isArray(rec.videos)) {
    const entries = rec.videos.map((e) => asRecord(e)).filter((e) => e != null);
    const labelOf = (e) => typeof e.quality === "string" ? e.quality : typeof e.type === "string" ? e.type : null;
    const urlOf = (e) => typeof e.url === "string" && e.url !== "" ? e.url : typeof e.filePath === "string" && e.filePath !== "" ? e.filePath : null;
    for (const e of entries) {
      const label = labelOf(e);
      if (label)
        qualities.push(label.replace(/p$/i, ""));
    }
    const byLabel = (want) => entries.find((e) => {
      const label = labelOf(e);
      return label != null && label.replace(/p$/i, "") === want && urlOf(e) != null;
    });
    const preferred = byLabel("720") ?? byLabel("540") ?? byLabel("1080") ?? entries.find((e) => urlOf(e) != null);
    if (preferred)
      url = urlOf(preferred);
  }
  if (!url && Array.isArray(rec.standbyUrls)) {
    const first = rec.standbyUrls.find((v) => typeof v === "string");
    if (typeof first === "string")
      url = first;
  }
  if (!url && Array.isArray(rec.videoUrls)) {
    const entries = rec.videoUrls.map((e) => asRecord(e)).filter((e) => e != null);
    for (const e of entries) {
      if (typeof e.quality === "string")
        qualities.push(e.quality);
    }
    const preferred = entries.find((e) => e.quality === "hd") ?? entries.find((e) => e.quality === "720p") ?? entries[0];
    if (preferred && typeof preferred.url === "string") {
      url = preferred.url;
    }
  }
  if (!url && typeof rec.videoUrls === "string") {
    const pairs = [...rec.videoUrls.matchAll(/'quality':\s*'([^']+)'[^}]*?'url':\s*'([^']+)'/g)];
    for (const m of pairs) {
      if (m[1])
        qualities.push(m[1]);
    }
    const hd = pairs.find((m) => m[1] === "hd");
    const chosen = hd ?? pairs[0];
    if (chosen?.[2])
      url = chosen[2];
  }
  if (!url) {
    const video = asRecord(rec.video);
    if (video) {
      for (const key of ["video_480", "video_720", "video_1080"]) {
        if (typeof video[key] === "string") {
          qualities.push(key.replace("video_", ""));
        }
      }
      url = typeof video.video_720 === "string" ? video.video_720 : typeof video.video_1080 === "string" ? video.video_1080 : typeof video.video_480 === "string" ? video.video_480 : null;
    }
  }
  if (!url && Array.isArray(rec.streams)) {
    const streams = rec.streams.map((s) => asRecord(s)).filter((s) => s != null);
    for (const s of streams) {
      if (typeof s.quality === "string") {
        qualities.push(s.quality.replace("p", ""));
      }
    }
    const preferred = streams.find((s) => s.quality === "720p") ?? streams[0];
    if (preferred && typeof preferred.url === "string") {
      url = preferred.url;
    }
  }
  if (!url && Array.isArray(rec.multiVideos)) {
    const videos = rec.multiVideos.map((v) => asRecord(v)).filter((v) => v != null);
    const preferred = videos.find((v) => v.type === "720p") ?? videos[0];
    if (preferred && typeof preferred.filePath === "string") {
      url = preferred.filePath;
      for (const v of videos) {
        if (typeof v.type === "string") {
          qualities.push(v.type.replace("p", ""));
        }
      }
    }
  }
  let contentKey = null;
  if (Array.isArray(rec.qualityList)) {
    const entries = rec.qualityList.map((e) => asRecord(e)).filter((e) => e != null);
    const withKey = entries.filter((e) => typeof e.key === "string" && /^[0-9a-fA-F]{32}$/.test(e.key));
    const match = withKey.find((e) => url !== null && e.url === url) ?? withKey[0];
    if (match && typeof match.key === "string") {
      contentKey = match.key.toLowerCase();
    }
  }
  return { url, qualities, contentKey };
}
function parseEpisodes(raw) {
  const recs = deepItems(raw).map((item) => asRecord(item)).filter((r) => r != null);
  const indexValues = recs.map((r) => toNumber(r.chapterIndex) ?? toNumber(r.index)).filter((n) => n != null);
  const indexIsOneBased = indexValues.length === recs.length && indexValues.length > 0 && !indexValues.includes(0);
  return recs.map((rec, idx) => {
    const zeroBased = toNumber(rec.chapterIndex) ?? toNumber(rec.index);
    const number = (zeroBased != null ? indexIsOneBased ? zeroBased : zeroBased + 1 : null) ?? toNumber(rec.episode) ?? toNumber(rec.episodeNo) ?? toNumber(rec.episodeNumber) ?? toNumber(rec.chapter_index) ?? toNumber(rec.serial_number) ?? toNumber(rec.number) ?? toNumber(rec.no) ?? toNumber(rec.seqNo) ?? toNumber(rec.episNum) ?? toNumber(rec.order) ?? toNumber(rec.idx) ?? idx + 1;
    const seconds = toNumber(rec.duration) ?? toNumber(rec.playTime) ?? toNumber(rec.duration_sec);
    return {
      number,
      title: firstString(rec, ["chapterName", "name", "title"]),
      thumbnail: firstString(rec, [
        "image",
        "cover",
        "episodeCover",
        "thumbnail",
        "first_frame",
        "coverUrl"
      ]),
      duration: seconds != null && seconds > 0 ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : null,
      locked: rec.isLocked === true || rec.isLock === true || rec.is_locked === 1 || rec.charged === true || rec.unlocked === false || toNumber(rec.isCharge) === 1,
      raw: rec
    };
  }).filter((e) => e != null).sort((a, b) => a.number - b.number);
}
function errOf(result) {
  if (result.ok)
    return { kind: "api_error", message: "Terjadi kesalahan." };
  return { kind: result.kind, message: result.message };
}
var BESPOKE_FAMILIES = new Set([
  "shortmax",
  "goodshort",
  "netshort",
  "dramawave",
  "reelshort",
  "flextv",
  "pinedrama",
  "melolo",
  "starshort",
  "freereels",
  "fundrama",
  "microdrama",
  "dotdrama",
  "rapidtv",
  "dramabite",
  "cubetv",
  "flareflow",
  "serialplus",
  "shortswave",
  "reelife",
  "topdrama",
  "zebrashort",
  "velolo",
  "vigloo",
  "flickreels",
  "reelbuzz",
  "happyshort",
  "stardusttv",
  "storyreel",
  "vibeshort",
  "moboreels",
  "raptdrama",
  "idrama"
]);
function familyOf(slug) {
  if (slug === "vibeshort")
    return "storyreel";
  return BESPOKE_FAMILIES.has(slug) ? slug : "uniform";
}
async function resolveAdapter(ctx, slug) {
  const clean = slug.toLowerCase();
  if (!/^[a-z0-9-]+$/.test(clean)) {
    return { error: `Slug provider "${slug}" tidak valid.` };
  }
  const info = await resolveProvider(ctx, clean);
  const inactive = inactiveMessage(info);
  if (inactive)
    return { error: inactive };
  let altBase = null;
  if (clean === "vibeshort") {
    const sibling = await resolveProvider(ctx, "storyreel");
    altBase = sibling.host ?? "https://storyreel.goodbos.online";
  }
  return {
    info,
    base: info.host ?? `https://${clean}.goodbos.online`,
    family: familyOf(clean),
    altBase
  };
}
function mediaBase(r) {
  return r.info.slug === "vibeshort" && r.altBase ? r.altBase : r.base;
}
async function uniformFetch(ctx, r, endpoint, params, opts = {}) {
  const slug = r.info.slug;
  const build = (lang) => {
    const qs = new URLSearchParams({ ...params, lang });
    return `/api/${slug}/${endpoint}?${qs.toString()}`;
  };
  const first = await buzzFetch(ctx, r.base, build("id"), "both", opts);
  if (first.ok || first.timeout)
    return first;
  if ((slug === "saros" || slug === "muse") && !first.ok && /invalid or expired token|kunci akses dramabuzz ditolak/i.test(first.message)) {
    for (const auth of ["xtoken", "keyparam", "bearer"]) {
      const alt = await buzzFetch(ctx, r.base, build("id"), auth, opts);
      if (alt.ok)
        return alt;
    }
    return {
      ok: false,
      kind: "api_error",
      message: `Kunci akses DramaBuzz ditolak oleh ${r.info.name} ("Invalid or expired token") di semua bentuk autentikasi. Provider ini memakai kunci aksesnya sendiri di luar DramaBuzz, jadi katalognya belum bisa dibuka dari situs ini.`
    };
  }
  return buzzFetch(ctx, r.base, build("in"), "both", opts);
}
function pageMeta(raw) {
  const rec = asRecord(raw);
  if (!rec)
    return { total: null, hasMore: null };
  let total = null;
  let hasMore = null;
  if (typeof rec.hasNext === "boolean")
    hasMore = rec.hasNext;
  const topTotal = toNumber(rec.total);
  if (topTotal != null && topTotal > 0)
    total = topTotal;
  const dataRec = asRecord(rec.data);
  for (const container of [rec.paging, dataRec?.paging]) {
    const p = asRecord(container);
    if (!p)
      continue;
    const pt = toNumber(p.total);
    const pg = toNumber(p.page);
    const ps = toNumber(p.page_size) ?? toNumber(p.pageSize);
    if (pt != null && pt > 0)
      total = pt;
    if (pt != null && pg != null && ps != null && ps > 0) {
      hasMore = pg * ps < pt;
    }
  }
  return { total, hasMore };
}
function cubetvRowItems(raw, provider) {
  const seen = new Set;
  const out = [];
  for (const section of cubetvRowSections(raw, provider)) {
    for (const item of section.items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    }
  }
  return out;
}
function cubetvRowSections(raw, provider) {
  const rec = asRecord(raw);
  const rows = rec && Array.isArray(rec.rows) ? rec.rows : [];
  const sections = [];
  for (const row of rows) {
    const r = asRecord(row);
    if (!r || !Array.isArray(r.videos))
      continue;
    const items = [];
    for (const v of r.videos) {
      const item = anyItemToDrama(v, provider);
      if (item)
        items.push(item);
    }
    if (items.length > 0) {
      sections.push({
        title: typeof r.moduleName === "string" && r.moduleName !== "" ? r.moduleName : "Pilihan",
        items
      });
    }
  }
  return sections;
}
function dramabiteHomeSections(raw, provider) {
  const rec = asRecord(raw);
  const modules = rec && Array.isArray(rec.module_list) ? rec.module_list : [];
  const sections = [];
  for (const mod of modules) {
    const m = asRecord(mod);
    if (!m || !Array.isArray(m.video_list))
      continue;
    const items = [];
    for (const v of m.video_list) {
      const item = anyItemToDrama(v, provider);
      if (item)
        items.push(item);
    }
    if (items.length > 0) {
      sections.push({
        title: typeof m.module_name === "string" && m.module_name !== "" ? m.module_name : "Pilihan",
        items
      });
    }
  }
  return sections;
}
async function fetchSearch(ctx, r, keyword, page, opts = {}) {
  const q = encodeURIComponent(keyword);
  switch (r.family) {
    case "shortmax":
      return buzzFetch(ctx, r.base, `/api/v1/search?lang=id&q=${q}&page=${page}`, "code", opts);
    case "goodshort":
      return buzzFetch(ctx, r.base, `/search?lang=in&q=${q}&page=${page}&size=24`, "code", opts);
    case "netshort":
      return buzzFetch(ctx, r.base, `/api/search?lang=in&q=${q}`, "both", opts);
    case "dramawave":
      return buzzFetch(ctx, r.base, `/api/search?lang=in&q=${q}`, "both", opts);
    case "reelshort":
      return buzzFetch(ctx, r.base, `/search?lang=in&q=${q}`, "both", opts);
    case "flextv":
      return buzzFetch(ctx, r.base, `/api/drama/search?keyword=${q}&page=${page}`, "both", opts);
    case "pinedrama":
      return buzzFetch(ctx, r.base, `/search?q=${q}&count=20&page=${page}&lang=id`, "code", opts);
    case "melolo":
      return buzzFetch(ctx, r.base, `/api/search?lang=id&q=${q}`, "code", opts);
    case "starshort":
      return buzzFetch(ctx, r.base, `/api/starshort/search?keyword=${q}&locale=id`, "code", opts);
    case "freereels":
      return buzzFetch(ctx, r.base, `/api/freereels/search?q=${q}&lang=id`, "both", opts);
    case "fundrama":
      return buzzFetch(ctx, r.base, `/api/fundrama/search?q=${q}&lang=id`, "code", opts);
    case "microdrama":
      return buzzFetch(ctx, r.base, `/api/microdrama/search?q=${q}&lang=id`, "code", opts);
    case "dotdrama":
      return buzzFetch(ctx, r.base, `/api/search?q=${q}&lang=id`, "both", opts);
    case "rapidtv":
      return buzzFetch(ctx, r.base, `/api/search?q=${q}&lang=id`, "both", opts);
    case "dramabite":
      return buzzFetch(ctx, r.base, `/search?q=${q}&lang=id`, "both", opts);
    case "cubetv":
      return buzzFetch(ctx, r.base, `/api/search?lang=id&q=${q}&page=${page}`, "both", opts);
    case "flareflow":
      return buzzFetch(ctx, r.base, `/api/search?lang=id&q=${q}`, "code", opts);
    case "serialplus":
      return buzzFetch(ctx, r.base, `/api/search?q=${q}&lang=id&page=${page}`, "code", opts);
    case "shortswave":
      return buzzFetch(ctx, r.base, `/api/search?q=${q}&lang=id`, "code", opts);
    case "reelife":
      return buzzFetch(ctx, r.base, `/api/v1/search?q=${q}&page=${page}&lang=id`, "both", opts);
    case "topdrama": {
      const all = await buzzFetch(ctx, r.base, `/dramas/all?lang=id`, "xtoken", opts);
      if (!all.ok)
        return all;
      const needle = keyword.toLowerCase();
      const filtered = deepItems(all.data).filter((item) => {
        const rec = asRecord(item);
        if (!rec)
          return false;
        const title = firstString(rec, ["title", "name", "videoName"]) ?? "";
        return title.toLowerCase().includes(needle);
      });
      return { ok: true, data: filtered };
    }
    case "vigloo":
      return buzzFetch(ctx, r.base, `/api/search?keyword=${q}&lang=id`, "xtoken", opts);
    case "flickreels":
      return buzzFetch(ctx, r.base, `/search?q=${q}&lang=en`, "both", opts);
    case "reelbuzz":
      return buzzFetch(ctx, r.base, `/api/search?q=${q}`, "code", opts);
    case "happyshort":
      return buzzFetch(ctx, r.base, `/api/hs/search?q=${q}&lang=id`, "both", opts);
    case "stardusttv":
      return buzzFetch(ctx, r.base, `/video/search?keyword=${q}&page=1&page_size=24&lang=id_ID`, "both", opts);
    case "storyreel":
      return buzzFetch(ctx, r.base, `/api/v1/search?q=${q}&lang=id`, "both", opts);
    case "moboreels":
      return buzzFetch(ctx, r.base, `/api/v1/search?q=${q}&lang=id`, "code", opts);
    case "raptdrama":
      return buzzFetch(ctx, r.base, `/api/raptdrama/search?query=${q}&page=${page}`, "both", opts);
    case "idrama": {
      const res = await idramaFetch(ctx, r, `/search?q=${q}&lang=id&page=${page}`, opts);
      if (res.ok)
        await stashIdramaRecords(ctx, res.data);
      return res;
    }
    case "zebrashort":
      return buzzFetch(ctx, r.base, `/dramas?search=${q}&page=${page}&pagesize=20`, "xtoken", opts);
    case "velolo":
      return buzzFetch(ctx, r.base, `/search?q=${q}&lang=id`, "both", opts);
    default: {
      if (opts.fast) {
        return buzzFetch(ctx, r.base, `/api/${r.info.slug}/search?query=${q}&lang=id`, "both", opts);
      }
      let result = await uniformFetch(ctx, r, "search", { query: keyword }, opts);
      if (!result.ok && !result.timeout) {
        const retry = await buzzFetch(ctx, r.base, `/api/${r.info.slug}/search?q=${q}&lang=id`, "both", opts);
        if (retry.ok)
          result = retry;
      }
      return result;
    }
  }
}
function findBookRecord(node, depth = 0) {
  const rec = asRecord(node);
  if (!rec || depth > 5)
    return null;
  const looksLikeBook = rec.bookId != null || rec.id != null || rec.playlet_id != null || rec.shortPlayId != null || rec.drama_id != null || rec.dramaId != null || rec.series_id != null || rec.series_name != null || rec.contentId != null || rec.videoid != null || rec.videoName != null || rec.dshame != null || rec.dcup != null || rec.dbunch != null || rec.title != null || rec.bookName != null || rec.name != null || rec.nsin != null || rec.nseri != null || rec.nfreed != null;
  if (looksLikeBook)
    return rec;
  for (const key of ["data", "book", "detail", "info", "rows", "video", "bookVo"]) {
    const found = findBookRecord(rec[key], depth + 1);
    if (found)
      return found;
  }
  for (const v of Object.values(rec)) {
    const found = findBookRecord(v, depth + 1);
    if (found)
      return found;
  }
  return null;
}
var subscriptionView = object({
  state: _enum(["none", "pending", "active", "expired"]),
  name: string2().nullable(),
  whatsapp: string2().nullable(),
  paymentMethod: string2().nullable(),
  priceIdr: number2(),
  startsAt: string2().nullable(),
  expiresAt: string2().nullable(),
  daysLeft: number2().nullable()
});
function subscriptionRowView(row) {
  if (!row) {
    return {
      state: "none",
      name: null,
      whatsapp: null,
      paymentMethod: null,
      priceIdr: SUBSCRIPTION_PRICE_IDR,
      startsAt: null,
      expiresAt: null,
      daysLeft: null
    };
  }
  const now = Date.now();
  let state = row.status;
  let daysLeft = null;
  if (row.status === "active" && row.expiresAt) {
    if (row.expiresAt.getTime() <= now) {
      state = "expired";
    } else {
      daysLeft = Math.ceil((row.expiresAt.getTime() - now) / 86400000);
    }
  }
  return {
    state,
    name: row.name,
    whatsapp: row.whatsapp,
    paymentMethod: row.paymentMethod ?? null,
    priceIdr: row.priceIdr,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    daysLeft
  };
}
function normalizeWhatsapp(raw) {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0"))
    digits = `62${digits.slice(1)}`;
  return digits;
}
async function latestSubscriptionForWhatsapp(ctx, normalizedWhatsapp) {
  const db = ctx.db();
  const rows = await db.select().from(subscriptions).orderBy(desc(subscriptions.id));
  return rows.find((r) => normalizeWhatsapp(r.whatsapp) === normalizedWhatsapp);
}
async function memberWhatsappForToken(ctx, token) {
  const db = ctx.db();
  const rows = await db.select().from(memberSessions).where(eq(memberSessions.token, token)).limit(1);
  const row = rows[0];
  return row ? normalizeWhatsapp(row.whatsapp) : null;
}
async function hasActiveSubscription(ctx, memberToken) {
  if (!memberToken)
    return false;
  const wa = await memberWhatsappForToken(ctx, memberToken);
  if (!wa)
    return false;
  const row = await latestSubscriptionForWhatsapp(ctx, wa);
  return subscriptionRowView(row).state === "active";
}
async function getAdminToken(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, "admin_token")).limit(1);
  const value = rows[0]?.value?.trim();
  return value ? value : null;
}
async function requireAdmin(ctx, presented) {
  const stored = await getAdminToken(ctx);
  if (!stored) {
    throw new Error("Token admin belum diatur. Buka halaman Admin untuk membuat token pertama.");
  }
  if (presented.trim() !== stored) {
    throw new Error("Token admin salah.");
  }
}
var LANG_NAMES = {
  id: "Indonesia",
  in: "Indonesia",
  en: "English",
  ms: "Melayu",
  th: "\u0E44\u0E17\u0E22 (Thai)",
  vi: "Ti\u1EBFng Vi\u1EC7t",
  zh: "\u4E2D\u6587 (Chinese)",
  ko: "\uD55C\uAD6D\uC5B4 (Korean)",
  ja: "\u65E5\u672C\u8A9E (Japanese)",
  hi: "\u0939\u093F\u0928\u094D\u0926\u0940 (Hindi)",
  tr: "T\xFCrk\xE7e",
  es: "Espa\xF1ol",
  pt: "Portugu\xEAs",
  fr: "Fran\xE7ais",
  de: "Deutsch",
  it: "Italiano",
  ar: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629 (Arabic)",
  bn: "\u09AC\u09BE\u0982\u09B2\u09BE (Bengali)",
  te: "\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41 (Telugu)",
  ta: "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD (Tamil)",
  pl: "Polski",
  ro: "Rom\xE2n\u0103",
  ru: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439",
  el: "\u0395\u03BB\u03BB\u03B7\u03BD\u03B9\u03BA\u03AC",
  nl: "Nederlands",
  sv: "Svenska",
  da: "Dansk",
  nb: "Norsk",
  no: "Norsk",
  hu: "Magyar",
  uk: "\u0423\u043A\u0440\u0430\u0457\u043D\u0441\u044C\u043A\u0430",
  cs: "\u010Ce\u0161tina",
  fil: "Filipino",
  tl: "Filipino"
};
function langPrimary(code) {
  return code.toLowerCase().replace("_", "-").split("-")[0] ?? "";
}
function langDisplayName(code) {
  return LANG_NAMES[langPrimary(code)] ?? code;
}
function extractSubtitles(raw) {
  const out = [];
  const seen = new Set;
  for (const key of ["subtitle_list", "subtitleList", "subtitles", "subtitle"]) {
    const list = raw[key];
    if (!Array.isArray(list))
      continue;
    for (const entry of list) {
      const rec = asRecord(entry);
      if (!rec)
        continue;
      const url = firstString(rec, ["url", "path", "file", "subtitle", "link"]);
      const lang = firstString(rec, [
        "language",
        "lang",
        "locale",
        "code",
        "srclang"
      ]);
      if (!url || !lang || seen.has(lang))
        continue;
      seen.add(lang);
      const label = firstString(rec, ["display_name", "displayName", "label", "name"]) ?? langDisplayName(lang);
      out.push({ lang, label, url });
    }
  }
  return out;
}
function pickDownloadFile(raw, streamUrl) {
  const isMp4 = (u) => u.split("?")[0]?.toLowerCase().endsWith(".mp4");
  for (const key of [
    "videoUrl720",
    "videoUrl",
    "videoUrl1080",
    "videoUrl540",
    "url",
    "video_url",
    "playUrl"
  ]) {
    const v = raw[key];
    if (typeof v === "string" && v !== "" && isMp4(v))
      return v;
  }
  return isMp4(streamUrl) ? streamUrl : null;
}
async function probePlaylistStatus(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA, Accept: "*/*" },
      signal: AbortSignal.timeout(12000)
    });
    await res.text().catch(() => "");
    return res.status;
  } catch {
    return 0;
  }
}
function extractRapidTvTitleVideo(rec) {
  if (!Array.isArray(rec.fbeer))
    return null;
  const entries = rec.fbeer.map((e) => asRecord(e)).filter((e) => e != null).filter((e) => typeof e.Bbar === "string" && e.Bbar !== "");
  if (entries.length === 0)
    return null;
  const labelOf = (e) => typeof e.Dweath === "string" ? e.Dweath.replace(/p$/i, "") : typeof e.Wempl === "number" ? String(e.Wempl) : null;
  const qualities = [];
  for (const e of entries) {
    const label = labelOf(e);
    if (label && !qualities.includes(label))
      qualities.push(label);
  }
  const preferred = entries.find((e) => labelOf(e) === "720") ?? entries.find((e) => labelOf(e) === "540") ?? entries.find((e) => labelOf(e) === "480") ?? entries.find((e) => labelOf(e) === "360") ?? entries[0];
  if (!preferred || typeof preferred.Bbar !== "string")
    return null;
  return {
    url: preferred.Bbar,
    qualities,
    durationSeconds: toNumber(preferred.Dcon)
  };
}
async function findRapidTvListRecord(ctx, r, dramaId) {
  for (let page = 1;page <= 6; page++) {
    const list = await buzzFetch(ctx, r.base, `/api/drama/list?lang=id&page=${page}&limit=50`, "both", { timeoutMs: 15000, maxRetries: 0 });
    if (!list.ok)
      return null;
    const items = deepItems(list.data);
    if (items.length === 0)
      return null;
    for (const item of items) {
      const mapped = anyItemToDrama(item, r.info.slug);
      if (mapped && mapped.id === dramaId) {
        return asRecord(item);
      }
    }
    if (items.length < 50)
      return null;
  }
  return null;
}
var IDRAMA_LOCK_MESSAGE = "Di iDrama, judul ini hanya bisa ditonton Episode 1-nya di sini. Episode berikutnya terkunci dari sananya dan tidak terbuka dengan langganan.";
var IDRAMA_SECURITY_ERROR = "\u7528\u6237\u5B89\u5168\u53C2\u6570\u9519\u8BEF";
async function idramaFetch(ctx, r, path, opts = {}) {
  const attempts = opts.fast ? 2 : 3;
  const backoffMs = [1200, 2500];
  let last = null;
  for (let i = 0;i < attempts; i++) {
    const res = await buzzFetch(ctx, r.base, path, "code", {
      timeoutMs: opts.timeoutMs ?? 20000,
      maxRetries: opts.maxRetries ?? 1
    });
    if (res.ok)
      return res;
    last = res;
    if (!res.message.includes(IDRAMA_SECURITY_ERROR))
      return res;
    if (i < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, backoffMs[i] ?? 2500));
    }
  }
  return last ?? {
    ok: false,
    kind: "api_error",
    message: "iDrama tidak merespons."
  };
}
function collectIdramaRecords(raw, out, depth = 0) {
  if (depth > 6 || raw == null)
    return;
  if (Array.isArray(raw)) {
    for (const el of raw)
      collectIdramaRecords(el, out, depth + 1);
    return;
  }
  const rec = asRecord(raw);
  if (!rec)
    return;
  if (typeof rec.short_play_name === "string" && rec.id != null) {
    out.set(String(rec.id), rec);
  }
  for (const v of Object.values(rec)) {
    if (v != null && typeof v === "object") {
      collectIdramaRecords(v, out, depth + 1);
    }
  }
}
async function stashIdramaRecords(ctx, raw) {
  const found = new Map;
  collectIdramaRecords(raw, found);
  for (const [id, rec] of found) {
    await writeCatalogCache(ctx, `idrama:record:${id}`, rec);
  }
}
async function loadIdramaRecord(ctx, dramaId) {
  const hit = await readCatalogCache(ctx, `idrama:record:${dramaId}`);
  if (!hit)
    return null;
  return { rec: hit.data, at: hit.at };
}
async function refreshIdramaRecord(ctx, r, dramaId, knownTitle) {
  const fromPayload = (raw) => {
    const map = new Map;
    collectIdramaRecords(raw, map);
    return map.get(dramaId) ?? null;
  };
  const hot = await idramaFetch(ctx, r, `/hot?lang=id`, {
    timeoutMs: 15000,
    maxRetries: 0
  });
  if (hot.ok) {
    await stashIdramaRecords(ctx, hot.data);
    const rec = fromPayload(hot.data);
    if (rec)
      return rec;
  }
  if (knownTitle) {
    const words = knownTitle.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean).slice(0, 3);
    if (words.length >= 2) {
      const q = encodeURIComponent(words.join(" "));
      for (let page = 1;page <= 2; page++) {
        const res = await idramaFetch(ctx, r, `/search?q=${q}&lang=id&page=${page}`, { timeoutMs: 15000, maxRetries: 0 });
        if (!res.ok)
          break;
        await stashIdramaRecords(ctx, res.data);
        const rec = fromPayload(res.data);
        if (rec)
          return rec;
        const meta = asRecord(asRecord(res.data)?.page);
        const totalPages = meta ? toNumber(meta.total_page) : null;
        if (totalPages != null && page >= totalPages)
          break;
      }
    }
  }
  return null;
}
var IDRAMA_PLAY_FRESH_MS = 45 * 60 * 1000;
var IDRAMA_PLAY_MAX_STASH_MS = 90 * 60 * 1000;
async function resolveIdramaRecord(ctx, r, dramaId, mode) {
  const stash = await loadIdramaRecord(ctx, dramaId);
  if (mode === "meta") {
    if (stash)
      return stash.rec;
    return refreshIdramaRecord(ctx, r, dramaId, null);
  }
  if (stash && Date.now() - stash.at < IDRAMA_PLAY_FRESH_MS) {
    return stash.rec;
  }
  const title = stash ? firstString(stash.rec, ["short_play_name"]) ?? null : null;
  const fresh = await refreshIdramaRecord(ctx, r, dramaId, title);
  if (fresh)
    return fresh;
  if (stash && Date.now() - stash.at < IDRAMA_PLAY_MAX_STASH_MS) {
    return stash.rec;
  }
  return null;
}
function idramaEpisodeOneStream(rec, supportsHevc) {
  const rpe = asRecord(rec.read_progress_episode);
  if (!rpe)
    return null;
  const list = Array.isArray(rpe.play_info_list) ? rpe.play_info_list : [];
  const entries = list.map((e) => asRecord(e)).filter((e) => e != null).filter((e) => e.is_vip !== true && typeof e.play_url === "string" && e.play_url !== "");
  const labelOf = (e) => typeof e.definition === "string" ? e.definition.replace(/p$/i, "") : null;
  const qualities = [];
  for (const e of entries) {
    const label = labelOf(e);
    if (label && !qualities.includes(label))
      qualities.push(label);
  }
  const codecOf = (e) => typeof e.codec === "string" ? e.codec.toLowerCase() : "";
  const isHevc = (e) => /hevc|hvc1|hev1/.test(codecOf(e));
  const isAvc = (e) => /avc|h\.?264|x264/.test(codecOf(e));
  const byLabel = (label) => entries.find((e) => labelOf(e) === label);
  let chosen;
  if (supportsHevc === false) {
    const avc = entries.filter(isAvc);
    const nonHevc = entries.filter((e) => !isHevc(e));
    chosen = (avc.length > 0 ? avc.reduce((a, b) => Number(labelOf(b) ?? 0) > Number(labelOf(a) ?? 0) ? b : a) : undefined) ?? nonHevc.find((e) => labelOf(e) === "540") ?? nonHevc[0] ?? byLabel("540") ?? entries[0];
  } else {
    chosen = byLabel("720") ?? byLabel("540") ?? entries[0];
  }
  if (!chosen || typeof chosen.play_url !== "string")
    return null;
  return {
    url: chosen.play_url,
    qualities,
    subtitles: extractSubtitles(rpe),
    definition: labelOf(chosen),
    avc: isAvc(chosen)
  };
}
async function fetchEpisodeMedia(ctx, r, dramaId, episode, opts) {
  const id = encodeURIComponent(dramaId);
  const name = r.info.name;
  const fail = (result) => result.ok ? { ok: false, kind: "api_error", message: "Terjadi kesalahan." } : { ok: false, kind: result.kind, message: result.message };
  if (r.family === "netshort") {
    const result = await buzzFetch(ctx, r.base, `/api/watch/${id}/${episode}?lang=in`, "both");
    if (!result.ok)
      return fail(result);
    const rec = asRecord(result.data);
    const inner = rec ? asRecord(rec.data) : null;
    const url = inner && typeof inner.videoUrl === "string" ? inner.videoUrl : null;
    if (!url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`
      };
    }
    const subtitles = inner ? extractSubtitles(inner) : [];
    return {
      ok: true,
      media: {
        streamUrl: url,
        qualities: [],
        subtitles,
        downloadUrl: url,
        downloadKind: "mp4",
        contentKey: null
      }
    };
  }
  if (r.family === "pinedrama") {
    const result = await buzzFetch(ctx, r.base, `/episode?id=${id}&ep=${episode}&lang=id`, "code");
    if (!result.ok)
      return fail(result);
    const rec = asRecord(result.data);
    const inner = rec ? asRecord(rec.data) ?? rec : null;
    const stream = inner ? extractStream(inner) : { url: null, qualities: [], contentKey: null };
    if (!inner || !stream.url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`
      };
    }
    const qualities = [...stream.qualities];
    const qLabel = typeof inner.quality === "string" ? /(\d{3,4})/.exec(inner.quality)?.[1] ?? null : null;
    if (qLabel && !qualities.includes(qLabel))
      qualities.push(qLabel);
    const downloadUrl = pickDownloadFile(inner, stream.url) ?? (stream.url.includes(".m3u8") ? null : stream.url);
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        qualities,
        subtitles: extractSubtitles(inner),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: stream.contentKey
      }
    };
  }
  if (r.family === "idrama") {
    if (episode !== 1) {
      return { ok: false, kind: "api_error", message: IDRAMA_LOCK_MESSAGE };
    }
    const rec = await resolveIdramaRecord(ctx, r, dramaId, "play");
    if (!rec) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode 1 judul ini belum bisa diambil dari ${name}: URL putar iDrama bertanda tangan dan hanya hidup sebentar, dan katalognya sedang tidak bisa dimuat ulang. Buka kembali judul ini dari katalog iDrama lalu coba lagi.`
      };
    }
    const stream = idramaEpisodeOneStream(rec, opts?.supportsHevc);
    if (!stream) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode 1 judul ini.`
      };
    }
    const transcode = opts?.supportsHevc === false && !stream.avc;
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        qualities: transcode && stream.definition ? [stream.definition] : stream.qualities,
        subtitles: stream.subtitles,
        downloadUrl: null,
        downloadKind: "hls",
        contentKey: null,
        hlsPrepareKey: transcode ? `idrama|${dramaId}|1|${stream.definition ?? "auto"}` : null
      }
    };
  }
  const watchPaths = {
    melolo: { path: `/api/video?id=${id}&ep=${episode}`, auth: "code" },
    starshort: {
      path: `/api/starshort/watch/${id}/${episode}?locale=id`,
      auth: "code"
    },
    microdrama: {
      path: `/api/microdrama/play/${id}/${episode}?lang=id`,
      auth: "code"
    },
    dotdrama: { path: `/api/drama/${id}/${episode}`, auth: "both" },
    reelife: {
      path: `/api/v1/play/${id}/${episode}?lang=id`,
      auth: "both"
    },
    reelbuzz: {
      path: `/api/drama/play?dramaId=${id}&ep=${episode}`,
      auth: "code"
    },
    topdrama: {
      path: `/dramas/${id}/episodes/${episode}?lang=id`,
      auth: "xtoken"
    },
    zebrashort: {
      path: `/dramas/${id}/play/${episode}`,
      auth: "xtoken"
    }
  };
  const watchSpec = watchPaths[r.family];
  if (watchSpec) {
    const result = await buzzFetch(ctx, r.base, watchSpec.path, watchSpec.auth);
    if (!result.ok)
      return fail(result);
    const outer = asRecord(result.data);
    const candidates = [
      outer,
      outer ? asRecord(outer.data) : null,
      findBookRecord(result.data)
    ].filter((c) => c != null);
    let rec = null;
    let stream = { url: null, qualities: [], contentKey: null };
    for (const candidate of candidates) {
      const s = extractStream(candidate);
      if (s.url) {
        rec = candidate;
        stream = s;
        break;
      }
      if (!rec)
        rec = candidate;
    }
    if (!rec || !stream.url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`
      };
    }
    const downloadUrl = pickDownloadFile(rec, stream.url) ?? (stream.url.includes(".m3u8") ? null : stream.url);
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        qualities: stream.qualities,
        subtitles: extractSubtitles(rec),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: stream.contentKey
      }
    };
  }
  if (r.family === "happyshort") {
    const eps = await buzzFetch(ctx, r.base, `/api/hs/episodes?id=${id}&lang=id`, "both");
    if (!eps.ok)
      return fail(eps);
    const rows = parseEpisodes(eps.data);
    const row = rows.find((e) => e.number === episode) ?? rows[episode - 1];
    const epId = row ? firstString(row.raw, ["id"]) : null;
    if (!row || !epId) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode ${episode} tidak ditemukan di ${name}.`
      };
    }
    const result = await buzzFetch(ctx, r.base, `/api/hs/play?id=${id}&ep=${encodeURIComponent(epId)}&lang=id`, "both");
    if (!result.ok)
      return fail(result);
    const rec = asRecord(result.data) ?? findBookRecord(result.data);
    const stream = rec ? extractStream(rec) : { url: null, qualities: [], contentKey: null };
    if (!rec || !stream.url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`
      };
    }
    const downloadUrl = pickDownloadFile(rec, stream.url);
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        qualities: stream.qualities,
        subtitles: extractSubtitles(rec),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: stream.contentKey
      }
    };
  }
  if (r.family === "rapidtv") {
    if (episode === 1) {
      const record = await findRapidTvListRecord(ctx, r, dramaId);
      const video = record ? extractRapidTvTitleVideo(record) : null;
      if (video) {
        return {
          ok: true,
          media: {
            streamUrl: video.url,
            qualities: video.qualities,
            subtitles: [],
            downloadUrl: video.url,
            downloadKind: "mp4",
            contentKey: null
          }
        };
      }
    }
    const play = await buzzFetch(ctx, r.base, `/api/drama/${id}/${episode}?lang=id`, "both", { timeoutMs: 15000, maxRetries: 0 });
    if (play.ok) {
      const outer = asRecord(play.data);
      const candidates = [
        outer,
        outer ? asRecord(outer.data) : null,
        findBookRecord(play.data)
      ].filter((c) => c != null);
      const rows = parseEpisodes(play.data);
      const row = rows.find((e) => e.number === episode) ?? rows[episode - 1];
      if (row)
        candidates.push(row.raw);
      for (const candidate of candidates) {
        const s = extractStream(candidate);
        if (s.url) {
          const downloadUrl = pickDownloadFile(candidate, s.url);
          return {
            ok: true,
            media: {
              streamUrl: s.url,
              qualities: s.qualities,
              subtitles: extractSubtitles(candidate),
              downloadUrl,
              downloadKind: downloadUrl ? "mp4" : "hls",
              contentKey: s.contentKey
            }
          };
        }
      }
    }
    return {
      ok: false,
      kind: "api_error",
      message: episode === 1 ? "Episode 1 judul ini belum bisa diambil dari RapidTV. Coba lagi nanti, atau tonton judul yang sama di FunDrama." : "Di RapidTV judul ini hanya ada Episode 1-nya. Untuk episode berikutnya, tonton judul yang sama di FunDrama."
    };
  }
  if (r.family === "shortswave") {
    const eps = await buzzFetch(ctx, r.base, `/api/drama/${id}/episodes?lang=id`, "code");
    if (!eps.ok)
      return fail(eps);
    const rows = parseEpisodes(eps.data);
    const row = rows.find((e) => e.number === episode) ?? rows[episode - 1];
    const chapterId = row ? firstString(row.raw, ["chapter_id"]) : null;
    if (!row || !chapterId) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode ${episode} tidak ditemukan di ${name}.`
      };
    }
    const streamUrl = `${r.base}/api/stream/${encodeURIComponent(dramaId)}/${encodeURIComponent(chapterId)}/v.m3u8?lang=id`;
    return {
      ok: true,
      media: {
        streamUrl,
        qualities: [],
        subtitles: [],
        downloadUrl: null,
        downloadKind: "hls",
        contentKey: null
      }
    };
  }
  if (r.family === "goodshort") {
    const pickFrom = (data) => {
      const rows = parseEpisodes(data);
      const row = rows.find((e) => e.number === episode) ?? rows[episode - 1];
      if (!row)
        return null;
      const stream = extractStream(row.raw);
      if (!stream.url)
        return null;
      return { url: stream.url, stream, raw: row.raw };
    };
    const seen = new Set;
    let accepted = null;
    let sawForbidden = false;
    const consider = async (pick) => {
      if (!pick || accepted || seen.has(pick.url))
        return;
      seen.add(pick.url);
      if (!pick.url.includes(".m3u8") && !pick.url.includes("/hls/")) {
        accepted = pick;
        return;
      }
      const status = await probePlaylistStatus(pick.url);
      if (status === 403) {
        sawForbidden = true;
        return;
      }
      accepted = pick;
    };
    const batch = await buzzFetch(ctx, r.base, `/batchload/${id}?lang=in`, "code");
    if (batch.ok)
      await consider(pickFrom(batch.data));
    if (!accepted) {
      const chapters = await buzzFetch(ctx, r.base, `/chapters/${id}?lang=in`, "code");
      if (chapters.ok) {
        await consider(pickFrom(chapters.data));
      } else if (!batch.ok && seen.size === 0) {
        return fail(chapters);
      }
    }
    if (!accepted && seen.size === 0) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode ${episode} tidak ditemukan di ${name}.`
      };
    }
    if (!accepted) {
      const alt = await buzzFetch(ctx, r.base, `/chapters/${id}?lang=id`, "code", { timeoutMs: 15000, maxRetries: 0 });
      if (alt.ok)
        await consider(pickFrom(alt.data));
    }
    if (!accepted) {
      return {
        ok: false,
        kind: "api_error",
        message: sawForbidden ? `Playlist ${name} ditolak servernya (HTTP 403) dari semua sumber URL episode ini, jadi episode ini belum bisa diputar. Coba lagi nanti, atau pilih judul/provider lain.` : `${name} tidak mengembalikan URL video untuk episode ini.`
      };
    }
    const acc = accepted;
    const downloadUrl = pickDownloadFile(acc.raw, acc.url);
    return {
      ok: true,
      media: {
        streamUrl: acc.url,
        qualities: acc.stream.qualities,
        subtitles: extractSubtitles(acc.raw),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: acc.stream.contentKey
      }
    };
  }
  let result;
  if (r.family === "shortmax") {
    result = await buzzFetch(ctx, r.base, `/api/v1/alleps/${id}?lang=id`, "code");
  } else if (r.family === "dramawave") {
    result = await buzzFetch(ctx, r.base, `/api/drama/${id}?lang=in`, "both");
  } else if (r.family === "reelshort") {
    result = await buzzFetch(ctx, r.base, `/allepisodes/${id}?lang=in`, "both");
  } else if (r.family === "flextv") {
    result = await buzzFetch(ctx, r.base, `/api/allepisodes?id=${id}`, "both");
  } else if (BESPOKE_FAMILIES.has(r.family)) {
    const episodePaths = {
      freereels: { path: `/api/freereels/drama/${id}?lang=id`, auth: "both" },
      fundrama: {
        path: `/api/fundrama/drama/${id}/episodes?lang=id`,
        auth: "code"
      },
      dramabite: { path: `/episodes/${id}?lang=id`, auth: "both" },
      cubetv: { path: `/api/episodes/${id}?lang=id`, auth: "both" },
      flareflow: { path: `/api/episodes?lang=id&id=${id}`, auth: "code" },
      serialplus: { path: `/api/episodes?id=${id}&lang=id`, auth: "code" },
      vigloo: { path: `/api/drama/${id}?lang=id`, auth: "xtoken" },
      flickreels: { path: `/batchload/${id}?lang=en`, auth: "both" },
      reelbuzz: { path: `/api/drama/detail?id=${id}`, auth: "code" },
      velolo: { path: `/drama/${id}?lang=id`, auth: "both" },
      stardusttv: {
        path: `/video/episodes?vid=${id}&lang=id_ID`,
        auth: "both"
      },
      storyreel: { path: `/api/v1/alleps/${id}?lang=id`, auth: "both" },
      moboreels: { path: `/api/v1/series/${id}`, auth: "code" },
      raptdrama: { path: `/api/raptdrama/episodes?id=${id}`, auth: "both" }
    };
    const spec = episodePaths[r.family];
    if (!spec) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak menyediakan daftar episode yang bisa diputar.`
      };
    }
    result = await buzzFetch(ctx, mediaBase(r), spec.path, spec.auth);
  } else {
    result = await uniformFetch(ctx, r, "allepisode", { bookId: dramaId });
  }
  if (!result.ok)
    return fail(result);
  const episodes = parseEpisodes(result.data);
  const ep = episodes.find((e) => e.number === episode) ?? episodes[episode - 1];
  if (!ep) {
    return {
      ok: false,
      kind: "api_error",
      message: `Episode ${episode} tidak ditemukan di ${name}.`
    };
  }
  const stream = extractStream(ep.raw);
  if (!stream.url) {
    return {
      ok: false,
      kind: "api_error",
      message: `${name} tidak mengembalikan URL video untuk episode ini.`
    };
  }
  const downloadUrl = pickDownloadFile(ep.raw, stream.url);
  return {
    ok: true,
    media: {
      streamUrl: stream.url,
      qualities: stream.qualities,
      subtitles: extractSubtitles(ep.raw),
      downloadUrl,
      downloadKind: downloadUrl ? "mp4" : "hls",
      contentKey: stream.contentKey
    }
  };
}
var audioLangCache = new Map;
async function fetchHlsAudioLanguages(streamUrl) {
  if (!streamUrl.includes(".m3u8"))
    return [];
  const cached = audioLangCache.get(streamUrl);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000)
    return cached.langs;
  let langs = [];
  try {
    const res = await fetch(streamUrl, {
      headers: { "User-Agent": BROWSER_UA, Accept: "application/x-mpegURL" },
      signal: AbortSignal.timeout(8000)
    });
    if (res.ok) {
      const text = await res.text();
      const seen = new Set;
      for (const line of text.split(`
`)) {
        if (!line.startsWith("#EXT-X-MEDIA:") || !line.includes("TYPE=AUDIO")) {
          continue;
        }
        const nameMatch = /NAME="([^"]+)"/.exec(line);
        const langMatch = /LANGUAGE="([^"]+)"/.exec(line);
        const code = langMatch?.[1] ?? nameMatch?.[1];
        if (!code || seen.has(code))
          continue;
        seen.add(code);
        langs.push({ code, name: langDisplayName(code) });
      }
    }
  } catch {
    langs = [];
  }
  if (audioLangCache.size > 60)
    audioLangCache.clear();
  audioLangCache.set(streamUrl, { at: Date.now(), langs });
  return langs;
}
var streamKindCache = new Map;
async function detectStreamKind(url) {
  const cached = streamKindCache.get(url);
  if (cached)
    return cached;
  const path = url.split("?")[0]?.toLowerCase() ?? "";
  let kind = null;
  if (path.endsWith(".m3u8")) {
    kind = "hls";
  } else if (/\.(mp4|webm|mov|m4v)$/.test(path)) {
    kind = "file";
  } else {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": BROWSER_UA, Range: "bytes=0-2047" },
        signal: AbortSignal.timeout(8000)
      });
      const type = res.headers.get("content-type") ?? "";
      if (type.includes("mpegurl") || type.includes("m3u8")) {
        kind = "hls";
      } else if (res.body) {
        const reader = res.body.getReader();
        const first = await reader.read();
        await reader.cancel().catch(() => {
          return;
        });
        if (first.value && first.value.length > 0) {
          const head = new TextDecoder().decode(first.value.subarray(0, 16));
          kind = head.startsWith("#EXTM3U") ? "hls" : "file";
        }
      }
    } catch {
      kind = null;
    }
  }
  const resolved = kind ?? "file";
  if (streamKindCache.size > 100)
    streamKindCache.clear();
  streamKindCache.set(url, resolved);
  return resolved;
}
function subtitleToVtt(raw) {
  const text = raw.replace(/^\uFEFF/, "");
  if (/^\s*WEBVTT/.test(text))
    return text;
  const body = text.replace(/(\d{1,2}:\d{2}:\d{2}),(\d{1,3})/g, "$1.$2").replace(/(\d{1,2}:\d{2}),(\d{1,3})/g, "$1.$2");
  return `WEBVTT

${body.trim()}
`;
}
var mediaSessions = new Map;
var MEDIA_SESSION_TTL_MS = 6 * 60 * 60 * 1000;
var MEDIA_SESSION_MAX = 100;
var PROXY_MAX_BYTES = 16 * 1024 * 1024;
var MEDIA_FILE_MAX_BYTES = 250 * 1024 * 1024;
function createMediaSession(media) {
  const now = Date.now();
  for (const [id, s] of mediaSessions) {
    if (now - s.createdAt > MEDIA_SESSION_TTL_MS)
      mediaSessions.delete(id);
  }
  while (mediaSessions.size >= MEDIA_SESSION_MAX) {
    const oldest = mediaSessions.keys().next().value;
    if (oldest === undefined)
      break;
    mediaSessions.delete(oldest);
  }
  const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  const allowed = new Set([media.streamUrl]);
  if (media.downloadUrl)
    allowed.add(media.downloadUrl);
  mediaSessions.set(id, {
    id,
    streamUrl: media.streamUrl,
    downloadUrl: media.downloadUrl,
    downloadKind: media.downloadKind,
    contentKey: media.contentKey,
    hlsPrepareKey: media.hlsPrepareKey ?? null,
    allowed,
    createdAt: now
  });
  return id;
}
function getMediaSession(id) {
  const s = mediaSessions.get(id);
  if (!s)
    return null;
  if (Date.now() - s.createdAt > MEDIA_SESSION_TTL_MS) {
    mediaSessions.delete(id);
    return null;
  }
  return s;
}
function playlistChildUrls(text, baseUrl) {
  const out = [];
  const push = (raw) => {
    try {
      const u = new URL(raw, baseUrl);
      if (u.protocol === "https:" || u.protocol === "http:") {
        out.push(u.toString());
      }
    } catch {}
  };
  for (const rawLine of text.split(`
`)) {
    const line = rawLine.trim();
    if (!line)
      continue;
    if (line.startsWith("#")) {
      for (const m of line.matchAll(/URI="([^"]+)"/g)) {
        if (m[1])
          push(m[1]);
      }
    } else {
      push(line);
    }
  }
  return out;
}
async function fetchMediaBytes(url, timeoutMs, maxBytes) {
  const res = await fetch(url, {
    headers: { "User-Agent": BROWSER_UA, Accept: "*/*" },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok)
    throw new Error(`Provider membalas HTTP ${res.status}.`);
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > maxBytes)
    throw new Error("Berkas media terlalu besar.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > maxBytes)
    throw new Error("Berkas media terlalu besar.");
  return { bytes, contentType: res.headers.get("content-type") ?? "" };
}
function isPlaylistBytes(p) {
  if (p.contentType.includes("mpegurl") || p.contentType.includes("m3u8")) {
    return true;
  }
  return new TextDecoder().decode(p.bytes.subarray(0, 7)).startsWith("#EXTM3U");
}
function bytesToBase64(bytes) {
  let binary = "";
  const CHUNK = 32768;
  for (let i = 0;i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}
function base64ToBytes(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0;i < binary.length; i++)
    bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function sniffMp4(bytes) {
  const u32 = (off) => ((bytes[off] ?? 0) << 24 | (bytes[off + 1] ?? 0) << 16 | (bytes[off + 2] ?? 0) << 8 | (bytes[off + 3] ?? 0)) >>> 0;
  const u64 = (off) => u32(off) * 4294967296 + u32(off + 4);
  const tag = (off) => String.fromCharCode(bytes[off] ?? 0, bytes[off + 1] ?? 0, bytes[off + 2] ?? 0, bytes[off + 3] ?? 0);
  const iter = (start, end) => {
    const out = [];
    let off = start;
    while (off + 8 <= end) {
      let size = u32(off);
      let header = 8;
      if (size === 1) {
        size = u64(off + 8);
        header = 16;
      } else if (size === 0) {
        size = end - off;
      }
      if (size < header || off + size > end)
        break;
      out.push({ offset: off, size, tag: tag(off + 4), body: off + header });
      off += size;
    }
    return out;
  };
  const find = (start, end, t) => iter(start, end).find((b) => b.tag === t) ?? null;
  const walk = (start, end, tags) => {
    let s = start;
    let e = end;
    let found = null;
    for (const t of tags) {
      found = find(s, e, t);
      if (!found)
        return null;
      s = found.body;
      e = found.offset + found.size;
    }
    return found;
  };
  const moov = find(0, bytes.length, "moov");
  if (!moov)
    return { format: null, encrypted: false };
  for (const trak of iter(moov.body, moov.offset + moov.size)) {
    if (trak.tag !== "trak")
      continue;
    const stbl = walk(trak.body, trak.offset + trak.size, [
      "mdia",
      "minf",
      "stbl"
    ]);
    if (!stbl)
      continue;
    const stsd = find(stbl.body, stbl.offset + stbl.size, "stsd");
    if (!stsd)
      continue;
    const format = tag(stsd.body + 12);
    const hasSenc = find(stbl.body, stbl.offset + stbl.size, "senc") != null;
    const isVideoEntry = ["avc1", "hvc1", "hev1", "encv", "mp4v", "vp09", "av01"].includes(format);
    if (isVideoEntry || format === "enca") {
      return {
        format,
        encrypted: format === "encv" || format === "enca" || hasSenc
      };
    }
  }
  return { format: null, encrypted: false };
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
var MEDIA_JOB_CHUNK_BYTES = 1536 * 1024;
var filePrepareStages = new Map;
var FILE_PREPARE_STALE_MS = 10 * 60 * 1000;
async function finishMediaJobQuiet(ctx, jobId) {
  await ctx.executePrivileged(Privileged.mediaJobFinish, { jobId }).catch(() => {
    return;
  });
}
async function readMediaJobOutput(ctx, jobId, outputBytes) {
  const parts = [];
  let off = 0;
  while (off < outputBytes) {
    const res = await ctx.executePrivileged(Privileged.mediaJobRead, {
      jobId,
      offset: off,
      length: MEDIA_JOB_CHUNK_BYTES
    });
    const chunk = base64ToBytes(res.chunkBase64);
    if (chunk.length === 0) {
      throw new Error("Server media mengembalikan potongan berkas kosong.");
    }
    parts.push(chunk);
    off += chunk.length;
    if (res.eof)
      break;
  }
  const total = parts.reduce((n, c) => n + c.byteLength, 0);
  if (total !== outputBytes) {
    throw new Error("Hasil penyiapan video tidak lengkap.");
  }
  const whole = new Uint8Array(total);
  let pos = 0;
  for (const c of parts) {
    whole.set(c, pos);
    pos += c.byteLength;
  }
  return whole;
}
async function advanceFilePrepare(ctx, sourceUrl, contentKey) {
  const cacheKey = `media-files/v3/${await sha256Hex(sourceUrl)}`;
  const head = await ctx.blobs.head(cacheKey);
  if (head)
    return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  const stage = filePrepareStages.get(cacheKey);
  try {
    if (stage) {
      const st = await ctx.executePrivileged(Privileged.mediaJobStatus, {
        jobId: stage.jobId
      });
      if (st.state === "running") {
        if (Date.now() - stage.startedAt > FILE_PREPARE_STALE_MS) {
          filePrepareStages.delete(cacheKey);
          await finishMediaJobQuiet(ctx, stage.jobId);
          return {
            status: "api_error",
            message: "Penyiapan video terhenti di server. Coba lagi."
          };
        }
        return { status: "preparing" };
      }
      filePrepareStages.delete(cacheKey);
      if (st.state === "error") {
        await finishMediaJobQuiet(ctx, stage.jobId);
        return {
          status: "api_error",
          message: st.message ?? "Proses media gagal di server."
        };
      }
      if (st.state === "missing") {
        return {
          status: "api_error",
          message: "Tugas penyiapan video hilang di server. Coba lagi."
        };
      }
      const bytes = await readMediaJobOutput(ctx, stage.jobId, st.outputBytes);
      await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp4" });
      await finishMediaJobQuiet(ctx, stage.jobId);
      return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
    }
    const fetched = await fetchMediaBytes(sourceUrl, 90000, MEDIA_FILE_MAX_BYTES);
    const sniff = sniffMp4(fetched.bytes);
    const needsDecrypt = sniff.encrypted && contentKey !== null;
    const needsTranscode = !sniff.encrypted && (sniff.format === "hvc1" || sniff.format === "hev1");
    if (!needsDecrypt && !needsTranscode) {
      await ctx.blobs.put(cacheKey, fetched.bytes, {
        contentType: fetched.contentType || "video/mp4"
      });
      return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
    }
    const { jobId } = await ctx.executePrivileged(Privileged.mediaJobStart, {});
    try {
      for (let off = 0;off < fetched.bytes.length; off += MEDIA_JOB_CHUNK_BYTES) {
        const end = Math.min(off + MEDIA_JOB_CHUNK_BYTES, fetched.bytes.length);
        const res = await ctx.executePrivileged(Privileged.mediaJobAppend, {
          jobId,
          chunkBase64: bytesToBase64(fetched.bytes.subarray(off, end))
        });
        if (res.received !== end) {
          throw new Error("Server media menerima berkas tidak lengkap.");
        }
      }
      const proc = await ctx.executePrivileged(Privileged.mediaJobProcessStart, {
        jobId,
        keyHex: needsDecrypt ? contentKey : null,
        expectedBytes: fetched.bytes.length
      });
      if (proc.state === "done") {
        const bytes = await readMediaJobOutput(ctx, jobId, proc.outputBytes);
        await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp4" });
        await finishMediaJobQuiet(ctx, jobId);
        return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
      }
      filePrepareStages.set(cacheKey, { jobId, startedAt: Date.now() });
      return { status: "preparing" };
    } catch (e) {
      await finishMediaJobQuiet(ctx, jobId);
      throw e;
    }
  } catch (e) {
    return {
      status: "api_error",
      message: e instanceof Error ? e.message : "Server tidak bisa menyiapkan file video. Coba lagi sebentar."
    };
  }
}
async function advanceHlsTranscodePrepare(ctx, session) {
  const cacheKey = `media-files/v4/${await sha256Hex(session.hlsPrepareKey ?? session.streamUrl)}`;
  const head = await ctx.blobs.head(cacheKey);
  if (head)
    return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  const stage = filePrepareStages.get(cacheKey);
  try {
    if (stage) {
      const st = await ctx.executePrivileged(Privileged.mediaJobStatus, {
        jobId: stage.jobId
      });
      if (st.state === "running") {
        if (Date.now() - stage.startedAt > FILE_PREPARE_STALE_MS) {
          filePrepareStages.delete(cacheKey);
          await finishMediaJobQuiet(ctx, stage.jobId);
          return {
            status: "api_error",
            message: "Penyiapan video terhenti di server. Coba lagi."
          };
        }
        return { status: "preparing" };
      }
      filePrepareStages.delete(cacheKey);
      if (st.state === "error") {
        await finishMediaJobQuiet(ctx, stage.jobId);
        return {
          status: "api_error",
          message: st.message ?? "Proses media gagal di server."
        };
      }
      if (st.state === "missing") {
        return {
          status: "api_error",
          message: "Tugas penyiapan video hilang di server. Coba lagi."
        };
      }
      const bytes = await readMediaJobOutput(ctx, stage.jobId, st.outputBytes);
      await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp4" });
      await finishMediaJobQuiet(ctx, stage.jobId);
      return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
    }
    const { jobId } = await ctx.executePrivileged(Privileged.mediaJobStart, {});
    try {
      await ctx.executePrivileged(Privileged.mediaJobPlaylistStart, {
        jobId,
        playlistUrl: session.streamUrl
      });
    } catch (e) {
      await finishMediaJobQuiet(ctx, jobId);
      throw e;
    }
    filePrepareStages.set(cacheKey, { jobId, startedAt: Date.now() });
    return { status: "preparing" };
  } catch (e) {
    return {
      status: "api_error",
      message: e instanceof Error ? e.message : "Server tidak bisa menyiapkan file video. Coba lagi sebentar."
    };
  }
}
async function resolveHlsDownloadParts(session) {
  const fetchText = async (url) => {
    const p = await fetchMediaBytes(url, 20000, PROXY_MAX_BYTES);
    return new TextDecoder().decode(p.bytes);
  };
  let mediaUrl = session.streamUrl;
  let mediaText = await fetchText(mediaUrl);
  if (mediaText.includes("#EXT-X-STREAM-INF")) {
    const lines = mediaText.split(`
`);
    let bestBandwidth = -1;
    let bestUrl = null;
    for (let i = 0;i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (!line.startsWith("#EXT-X-STREAM-INF"))
        continue;
      const bw = Number(/BANDWIDTH=(\d+)/.exec(line)?.[1] ?? 0);
      const uri = (lines[i + 1] ?? "").trim();
      if (uri && !uri.startsWith("#") && bw > bestBandwidth) {
        bestBandwidth = bw;
        bestUrl = new URL(uri, mediaUrl).toString();
      }
    }
    if (!bestUrl)
      throw new Error("Varian video tidak ditemukan di playlist.");
    mediaUrl = bestUrl;
    mediaText = await fetchText(mediaUrl);
  }
  if (mediaText.includes("#EXT-X-KEY")) {
    throw new Error("Stream ini terenkripsi (AES-128), jadi file rakitannya tidak akan bisa diputar \u2014 unduhan tidak disediakan untuk stream ini. Tonton langsung di pemutar.");
  }
  const segments = [];
  let initUri = null;
  for (const rawLine of mediaText.split(`
`)) {
    const line = rawLine.trim();
    if (line.startsWith("#EXT-X-MAP:")) {
      initUri = /URI="([^"]+)"/.exec(line)?.[1] ?? null;
    } else if (line !== "" && !line.startsWith("#")) {
      segments.push(line);
    }
  }
  if (segments.length === 0)
    throw new Error("Segmen video tidak ditemukan.");
  if (segments.length > HLS_DOWNLOAD_MAX_PARTS) {
    throw new Error("Episode ini terlalu besar untuk diunduh.");
  }
  const parts = segments.map((p) => new URL(p, mediaUrl).toString());
  if (initUri)
    parts.unshift(new URL(initUri, mediaUrl).toString());
  return parts;
}
var hlsDownloadStages = new Map;
var HLS_DOWNLOAD_MAX_PARTS = 600;
var HLS_DOWNLOAD_SLICE_MS = 12000;
var HLS_DOWNLOAD_STALE_MS = 10 * 60 * 1000;
async function advanceHlsDownload(ctx, session) {
  const cacheKey = `media-downloads/${await sha256Hex(session.streamUrl)}.ts`;
  const head = await ctx.blobs.head(cacheKey);
  if (head)
    return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  let stage = hlsDownloadStages.get(cacheKey);
  try {
    if (stage && Date.now() - stage.startedAt > HLS_DOWNLOAD_STALE_MS) {
      hlsDownloadStages.delete(cacheKey);
      await finishMediaJobQuiet(ctx, stage.jobId);
      return {
        status: "api_error",
        message: "Penyiapan unduhan terhenti di server. Coba lagi."
      };
    }
    if (!stage) {
      const partUrls = await resolveHlsDownloadParts(session);
      const { jobId } = await ctx.executePrivileged(Privileged.mediaJobStart, {});
      stage = { jobId, partUrls, nextIndex: 0, appendedBytes: 0, startedAt: Date.now() };
      hlsDownloadStages.set(cacheKey, stage);
    }
    const deadline = Date.now() + HLS_DOWNLOAD_SLICE_MS;
    while (stage.nextIndex < stage.partUrls.length) {
      const url = stage.partUrls[stage.nextIndex];
      if (url === undefined)
        break;
      const part = await fetchMediaBytes(url, 20000, PROXY_MAX_BYTES);
      for (let off = 0;off < part.bytes.length; off += MEDIA_JOB_CHUNK_BYTES) {
        const end = Math.min(off + MEDIA_JOB_CHUNK_BYTES, part.bytes.length);
        const res = await ctx.executePrivileged(Privileged.mediaJobAppend, {
          jobId: stage.jobId,
          chunkBase64: bytesToBase64(part.bytes.subarray(off, end))
        });
        if (res.received !== stage.appendedBytes + end) {
          throw new Error("Server media menerima segmen tidak lengkap.");
        }
      }
      stage.appendedBytes += part.bytes.length;
      stage.nextIndex += 1;
      if (stage.nextIndex < stage.partUrls.length && Date.now() > deadline) {
        return { status: "preparing" };
      }
    }
    const fin = await ctx.executePrivileged(Privileged.mediaJobFinalizeCopy, {
      jobId: stage.jobId
    });
    if (fin.outputBytes !== stage.appendedBytes) {
      throw new Error("Hasil rakitan unduhan tidak lengkap.");
    }
    const bytes = await readMediaJobOutput(ctx, stage.jobId, fin.outputBytes);
    await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp2t" });
    hlsDownloadStages.delete(cacheKey);
    await finishMediaJobQuiet(ctx, stage.jobId);
    return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  } catch (e) {
    if (stage) {
      hlsDownloadStages.delete(cacheKey);
      await finishMediaJobQuiet(ctx, stage.jobId);
    }
    return {
      status: "api_error",
      message: e instanceof Error ? e.message : "Server tidak bisa menyiapkan unduhan. Coba lagi sebentar."
    };
  }
}
async function buildNativePlaylist(ctx, session) {
  const cacheKey = `proxy-hls/${await sha256Hex(`playlist:${session.id}:${session.streamUrl}`)}`;
  const existing = await ctx.blobs.head(cacheKey);
  if (existing)
    return ctx.blobs.getUrl(cacheKey);
  const deadline = Date.now() + 12000;
  const playlistRef = (u) => u.startsWith("./blobs/") ? u.slice("./blobs/".length) : u;
  const storeSegment = async (url) => {
    const key = `proxy-hls/${await sha256Hex(url)}`;
    const head = await ctx.blobs.head(key);
    if (!head) {
      if (Date.now() > deadline)
        return null;
      const seg = await fetchMediaBytes(url, 30000, PROXY_MAX_BYTES);
      await ctx.blobs.put(key, seg.bytes, {
        contentType: seg.contentType || "video/mp2t"
      });
    }
    return playlistRef(await ctx.blobs.getUrl(key));
  };
  let segmentCount = 0;
  const rewriteMediaPlaylist = async (playlistUrl) => {
    const res = await fetchMediaBytes(playlistUrl, 20000, PROXY_MAX_BYTES);
    const lines = new TextDecoder().decode(res.bytes).split(`
`);
    const jobs = [];
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (!line)
        return;
      if (line.startsWith("#")) {
        if (line.startsWith("#EXT-X-MAP") || line.startsWith("#EXT-X-KEY")) {
          const m = /URI="([^"]+)"/.exec(line);
          if (m?.[1]) {
            jobs.push({ index: i, url: new URL(m[1], playlistUrl).toString() });
          }
        }
      } else {
        jobs.push({ index: i, url: new URL(line, playlistUrl).toString() });
      }
    });
    segmentCount += jobs.length;
    if (segmentCount > 1500) {
      throw new Error("Episode ini terlalu besar untuk disiapkan.");
    }
    const stored = new Map;
    for (let i = 0;i < jobs.length; i += 6) {
      const batch = jobs.slice(i, i + 6);
      const urls = await Promise.all(batch.map((j) => storeSegment(j.url)));
      let deferred = false;
      batch.forEach((j, k) => {
        const u = urls[k];
        if (u == null)
          deferred = true;
        else
          stored.set(j.index, u);
      });
      if (deferred)
        return null;
    }
    return lines.map((raw, i) => {
      const replacement = stored.get(i);
      if (replacement === undefined)
        return raw;
      if (raw.trim().startsWith("#")) {
        return raw.replace(/URI="[^"]+"/, `URI="${replacement}"`);
      }
      return replacement;
    }).join(`
`);
  };
  const storePlaylist = async (kind, url) => {
    const key = `proxy-hls/${await sha256Hex(`${kind}:${url}`)}`;
    const existingSub = await ctx.blobs.head(key);
    if (existingSub)
      return playlistRef(await ctx.blobs.getUrl(key));
    const text = await rewriteMediaPlaylist(url);
    if (text === null)
      return null;
    await ctx.blobs.put(key, text, {
      contentType: "application/vnd.apple.mpegurl"
    });
    return playlistRef(await ctx.blobs.getUrl(key));
  };
  const master = await fetchMediaBytes(session.streamUrl, 20000, PROXY_MAX_BYTES);
  const masterText = new TextDecoder().decode(master.bytes);
  let finalText;
  if (masterText.includes("#EXT-X-STREAM-INF")) {
    const lines = masterText.split(`
`);
    const replacements = new Map;
    const pending = [];
    let deferred = false;
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (line.startsWith("#EXT-X-MEDIA:") && line.includes("URI=")) {
        const m = /URI="([^"]+)"/.exec(line);
        if (m?.[1]) {
          const abs = new URL(m[1], session.streamUrl).toString();
          pending.push(storePlaylist("media", abs).then((u) => {
            if (u === null)
              deferred = true;
            else
              replacements.set(i, u);
          }));
        }
      }
    });
    for (let i = 0;i < lines.length; i++) {
      if (!(lines[i] ?? "").trim().startsWith("#EXT-X-STREAM-INF"))
        continue;
      for (let j = i + 1;j < lines.length; j++) {
        const l = (lines[j] ?? "").trim();
        if (!l)
          continue;
        if (l.startsWith("#"))
          break;
        const abs = new URL(l, session.streamUrl).toString();
        pending.push(storePlaylist("variant", abs).then((u) => {
          if (u === null)
            deferred = true;
          else
            replacements.set(j, u);
        }));
        break;
      }
    }
    await Promise.all(pending);
    if (deferred)
      return null;
    finalText = lines.map((raw, i) => {
      const r = replacements.get(i);
      if (r === undefined)
        return raw;
      if (raw.trim().startsWith("#")) {
        return raw.replace(/URI="[^"]+"/, `URI="${r}"`);
      }
      return r;
    }).join(`
`);
  } else {
    finalText = await rewriteMediaPlaylist(session.streamUrl);
  }
  if (finalText === null)
    return null;
  await ctx.blobs.put(cacheKey, finalText, {
    contentType: "application/vnd.apple.mpegurl"
  });
  return ctx.blobs.getUrl(cacheKey);
}
var CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;
async function readCatalogCache(ctx, key) {
  try {
    const db = ctx.db();
    const rows = await db.select().from(catalogCache).where(eq(catalogCache.key, key)).limit(1);
    const row = rows[0];
    if (!row)
      return null;
    const data = JSON.parse(row.payload);
    if (!data || typeof data !== "object")
      return null;
    return { data, at: row.updatedAt };
  } catch {
    return null;
  }
}
async function writeCatalogCache(ctx, key, payload) {
  try {
    const db = ctx.db();
    const at = Date.now();
    await db.insert(catalogCache).values({ key, payload: JSON.stringify(payload), updatedAt: at }).onConflictDoUpdate({
      target: catalogCache.key,
      set: { payload: JSON.stringify(payload), updatedAt: at }
    });
  } catch {}
}
async function clearCatalogCache(ctx) {
  try {
    const db = ctx.db();
    await db.delete(catalogCache);
  } catch {}
  directoryCache = null;
}
async function withCatalogCache(ctx, key, forceRefresh, live) {
  const hit = await readCatalogCache(ctx, key);
  if (!forceRefresh && hit && hit.data.status === "ok" && Date.now() - hit.at < CATALOG_CACHE_TTL_MS) {
    return { ...hit.data, stale: false, cachedAt: hit.at };
  }
  const result = await live();
  if (result.status === "ok") {
    const at = Date.now();
    await writeCatalogCache(ctx, key, result);
    return { ...result, stale: false, cachedAt: at };
  }
  if (hit && hit.data.status === "ok") {
    return { ...hit.data, stale: true, cachedAt: hit.at };
  }
  return { ...result, stale: false, cachedAt: null };
}
var PINE_WALK_KEY = "walk:pinedrama";
var PINE_PAGE = 24;
var PINE_WINDOW = 48;
var PINE_SLICE_MS = 9000;
async function pinedramaBrowseCatalog(ctx, r, page) {
  const slug = r.info.slug;
  const errPayload = (result) => {
    const err = errOf(result);
    return {
      status: err.kind,
      message: err.message,
      items: [],
      hasMore: false,
      totalCount: null,
      stale: false,
      cachedAt: null
    };
  };
  let state = null;
  const stored = await readCatalogCache(ctx, PINE_WALK_KEY);
  if (stored && stored.data && stored.data.v === 1) {
    state = stored.data;
    if (state.done && state.finishedAt != null && Date.now() - state.finishedAt > CATALOG_CACHE_TTL_MS) {
      state = null;
    }
  }
  if (!state) {
    const cats = await buzzFetch(ctx, r.base, `/category?lang=id`, "code", {
      timeoutMs: 8000,
      maxRetries: 0
    });
    if (!cats.ok)
      return errPayload(cats);
    const rec = asRecord(cats.data);
    const catList = rec && Array.isArray(rec.categories) ? rec.categories : [];
    const catIds = [];
    for (const c of catList) {
      const cr = asRecord(c);
      if (!cr)
        continue;
      if (toNumber(cr.scene) !== 3)
        continue;
      const id = typeof cr.category_id === "string" ? cr.category_id : null;
      if (id)
        catIds.push(id);
    }
    if (catIds.length === 0) {
      return errPayload({
        ok: false,
        kind: "api_error",
        message: "PineDrama tidak mengembalikan daftar kategori katalog."
      });
    }
    state = {
      v: 1,
      catIds,
      catIdx: 0,
      pageInCat: 1,
      items: [],
      done: false,
      finishedAt: null
    };
  }
  const target = (page - 1) * PINE_PAGE + PINE_WINDOW;
  const deadline = Date.now() + PINE_SLICE_MS;
  let lastError = null;
  const seen = new Set(state.items.map((i) => i.id));
  while (!state.done && state.items.length < target && Date.now() < deadline) {
    const catId = state.catIds[state.catIdx];
    if (catId == null) {
      state.done = true;
      state.finishedAt = Date.now();
      break;
    }
    const result = await buzzFetch(ctx, r.base, `/category?id=${encodeURIComponent(catId)}&count=20&page=${state.pageInCat}&lang=id`, "code", { timeoutMs: 8000, maxRetries: 0 });
    if (!result.ok) {
      lastError = result;
      break;
    }
    const pageItems = toDramaList(result.data, slug);
    for (const item of pageItems) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        state.items.push(item);
      }
    }
    const rec = asRecord(result.data);
    const hasMore = rec != null && rec.has_more === true;
    if (hasMore && pageItems.length > 0) {
      state.pageInCat += 1;
    } else {
      state.catIdx += 1;
      state.pageInCat = 1;
      if (state.catIdx >= state.catIds.length) {
        state.done = true;
        state.finishedAt = Date.now();
      }
    }
  }
  await writeCatalogCache(ctx, PINE_WALK_KEY, state);
  if (state.items.length === 0 && lastError) {
    return errPayload(lastError);
  }
  const start = (page - 1) * PINE_PAGE;
  const items = state.items.slice(start, start + PINE_WINDOW);
  return {
    status: "ok",
    message: null,
    items,
    hasMore: !state.done || state.items.length > start + PINE_WINDOW,
    totalCount: state.done ? state.items.length : null,
    stale: false,
    cachedAt: state.finishedAt
  };
}
var IDRAMA_WALK_KEY = "walk:idrama";
var IDRAMA_PAGE = 24;
var IDRAMA_WINDOW = 48;
var IDRAMA_SLICE_MS = 9000;
async function idramaBrowseCatalog(ctx, r, page) {
  const slug = r.info.slug;
  const errPayload = (result) => {
    const err = errOf(result);
    return {
      status: err.kind,
      message: err.message,
      items: [],
      hasMore: false,
      totalCount: null,
      stale: false,
      cachedAt: null
    };
  };
  const walkOpts = { timeoutMs: 8000, maxRetries: 0 };
  let state = null;
  const stored = await readCatalogCache(ctx, IDRAMA_WALK_KEY);
  if (stored && stored.data && stored.data.v === 1) {
    state = stored.data;
    if (state.done && state.finishedAt != null && Date.now() - state.finishedAt > CATALOG_CACHE_TTL_MS) {
      state = null;
    }
  }
  if (!state) {
    state = {
      v: 1,
      channels: null,
      channelIdx: 0,
      sections: null,
      sectionIdx: 0,
      pageInSection: 1,
      items: [],
      done: false,
      finishedAt: null
    };
  }
  const target = (page - 1) * IDRAMA_PAGE + IDRAMA_WINDOW;
  const deadline = Date.now() + IDRAMA_SLICE_MS;
  let lastError = null;
  const seen = new Set(state.items.map((i) => i.id));
  const finishChannel = () => {
    state.channelIdx += 1;
    state.sections = null;
    state.sectionIdx = 0;
    state.pageInSection = 1;
    if (state.channels && state.channelIdx >= state.channels.length) {
      state.done = true;
      state.finishedAt = Date.now();
    }
  };
  while (!state.done && state.items.length < target && Date.now() < deadline) {
    if (state.channels == null) {
      const home = await idramaFetch(ctx, r, `/home?lang=id`, walkOpts);
      if (!home.ok) {
        lastError = home;
        break;
      }
      const navList = asRecord(home.data)?.list;
      const channels = [];
      if (Array.isArray(navList)) {
        for (const entry of navList) {
          const e = asRecord(entry);
          if (!e)
            continue;
          const subs = Array.isArray(e.sub_navs) ? e.sub_navs : [];
          if (subs.length > 0) {
            for (const s of subs) {
              const sr = asRecord(s);
              if (sr && typeof sr.key === "string" && sr.key !== "") {
                channels.push({
                  key: sr.key,
                  title: typeof sr.title === "string" ? sr.title : ""
                });
              }
            }
          } else if (typeof e.key === "string" && e.key.startsWith("channel_")) {
            channels.push({
              key: e.key,
              title: typeof e.title === "string" ? e.title : ""
            });
          }
        }
      }
      state.channels = channels;
      if (channels.length === 0) {
        state.done = true;
        state.finishedAt = Date.now();
        break;
      }
      continue;
    }
    const channel = state.channels[state.channelIdx];
    if (!channel) {
      state.done = true;
      state.finishedAt = Date.now();
      break;
    }
    if (state.sections == null) {
      const tab = await idramaFetch(ctx, r, `/tab/${encodeURIComponent(channel.key)}?lang=id`, walkOpts);
      if (!tab.ok) {
        lastError = tab;
        break;
      }
      await stashIdramaRecords(ctx, tab.data);
      const sections = [];
      if (Array.isArray(tab.data)) {
        for (const el of tab.data) {
          const sr = asRecord(el);
          if (sr && typeof sr.id === "string" && sr.id !== "") {
            sections.push({
              id: sr.id,
              title: typeof sr.title === "string" ? sr.title : ""
            });
          }
        }
      }
      state.sections = sections;
      state.sectionIdx = 0;
      state.pageInSection = 1;
      if (sections.length === 0)
        finishChannel();
      continue;
    }
    const section = state.sections[state.sectionIdx];
    if (!section) {
      finishChannel();
      continue;
    }
    const result = await idramaFetch(ctx, r, `/section/${encodeURIComponent(section.id)}?lang=id&page=${state.pageInSection}`, walkOpts);
    if (!result.ok) {
      lastError = result;
      break;
    }
    await stashIdramaRecords(ctx, result.data);
    const rec = asRecord(result.data);
    const plays = rec && Array.isArray(rec.short_plays) ? rec.short_plays : [];
    const pageItems = toDramaList(plays, slug);
    for (const item of pageItems) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        state.items.push(item);
      }
    }
    const hasMore = rec != null && rec.has_more === true;
    if (hasMore && pageItems.length > 0) {
      state.pageInSection += 1;
    } else {
      state.sectionIdx += 1;
      state.pageInSection = 1;
      if (state.sectionIdx >= state.sections.length)
        finishChannel();
    }
    if (!state.done && state.items.length < target) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }
  await writeCatalogCache(ctx, IDRAMA_WALK_KEY, state);
  if (state.items.length === 0 && lastError) {
    return errPayload(lastError);
  }
  const start = (page - 1) * IDRAMA_PAGE;
  const items = state.items.slice(start, start + IDRAMA_WINDOW);
  return {
    status: "ok",
    message: null,
    items,
    hasMore: !state.done || state.items.length > start + IDRAMA_WINDOW,
    totalCount: null,
    stale: false,
    cachedAt: state.finishedAt
  };
}
async function fetchHighlightsLive(ctx, provider) {
  const r = await resolveAdapter(ctx, provider);
  if ("error" in r) {
    return { status: "api_error", message: r.error, items: [], hasMore: false };
  }
  const slug = r.info.slug;
  let result;
  switch (r.family) {
    case "shortmax":
      result = await buzzFetch(ctx, r.base, `/api/v1/popular?lang=id&page=1`, "code");
      break;
    case "goodshort":
      result = await buzzFetch(ctx, r.base, `/home?lang=in&channel=-1&page=1&size=24`, "code");
      break;
    case "netshort":
      result = await buzzFetch(ctx, r.base, `/api/home/1?lang=in`, "both");
      break;
    case "dramawave":
      result = await buzzFetch(ctx, r.base, `/api/home?lang=in`, "both");
      break;
    case "reelshort":
      result = await buzzFetch(ctx, r.base, `/trending?lang=in`, "both");
      break;
    case "flextv":
      result = await buzzFetch(ctx, r.base, `/api/drama/popular`, "both");
      break;
    case "pinedrama":
      result = await buzzFetch(ctx, r.base, `/home?scene=2&count=15&page=1&lang=id`, "code");
      break;
    case "melolo":
      result = await buzzFetch(ctx, r.base, `/api/home?lang=id&offset=0`, "code");
      break;
    case "idrama": {
      const hot = await idramaFetch(ctx, r, `/hot?lang=id`);
      if (hot.ok) {
        await stashIdramaRecords(ctx, hot.data);
        const rec = asRecord(hot.data);
        const items = rec ? toDramaList(rec.hot_drama_list, slug) : [];
        if (items.length > 0) {
          return { status: "ok", message: null, items, hasMore: false };
        }
        result = {
          ok: false,
          kind: "api_error",
          message: `${r.info.name} tidak mengembalikan data drama saat ini.`
        };
      } else {
        result = hot;
      }
      break;
    }
    case "starshort":
      result = await buzzFetch(ctx, r.base, `/api/starshort/content/trending?locale=id`, "code");
      break;
    case "freereels":
      result = await buzzFetch(ctx, r.base, `/api/freereels/popular?page=1&lang=id`, "both");
      break;
    case "fundrama":
      result = await buzzFetch(ctx, r.base, `/api/fundrama/dramas?lang=id&page=1&limit=20`, "code");
      break;
    case "microdrama":
      result = await buzzFetch(ctx, r.base, `/api/microdrama/list?lang=id&page=1&limit=20`, "code");
      break;
    case "dotdrama":
      result = await buzzFetch(ctx, r.base, `/api/drama/list?lang=id&page=1&limit=18`, "both");
      break;
    case "rapidtv":
      result = await buzzFetch(ctx, r.base, `/api/drama/list?lang=id&page=1&limit=18`, "both");
      break;
    case "dramabite":
      result = await buzzFetch(ctx, r.base, `/module?page=1&lang=id`, "both");
      break;
    case "cubetv": {
      result = await buzzFetch(ctx, r.base, `/api/home?lang=id&page=1`, "both");
      if (result.ok) {
        const items = cubetvRowItems(result.data, slug);
        return {
          status: "ok",
          message: null,
          items,
          hasMore: false
        };
      }
      break;
    }
    case "flareflow":
      result = await buzzFetch(ctx, r.base, `/api/trending?lang=id`, "code");
      break;
    case "serialplus":
      result = await buzzFetch(ctx, r.base, `/api/home?lang=id&page=1`, "code");
      break;
    case "shortswave":
      result = await buzzFetch(ctx, r.base, `/api/home?page=1&lang=id`, "code");
      break;
    case "reelife":
      result = await buzzFetch(ctx, r.base, `/api/v1/home?page=1&lang=id`, "both");
      break;
    case "topdrama":
      result = await buzzFetch(ctx, r.base, `/dramas?page=1&size=20&lang=id`, "xtoken");
      break;
    case "zebrashort":
      result = await buzzFetch(ctx, r.base, `/dramas/top?pagesize=20`, "xtoken");
      break;
    case "velolo":
      result = await buzzFetch(ctx, r.base, `/hot?lang=id`, "both");
      break;
    case "vigloo":
      result = await buzzFetch(ctx, r.base, `/api/dramas?limit=20&offset=0&lang=id`, "xtoken");
      break;
    case "flickreels":
      result = await buzzFetch(ctx, r.base, `/api/home?lang=en&page=1`, "both");
      break;
    case "reelbuzz":
      result = await buzzFetch(ctx, r.base, `/api/dramas?offset=0&limit=20`, "code");
      break;
    case "happyshort":
      result = await buzzFetch(ctx, r.base, `/api/hs/home?page=1&size=20&lang=id`, "both");
      break;
    case "stardusttv":
      result = await buzzFetch(ctx, r.base, `/video/hot-list?page=1&page_size=20&lang=id_ID`, "both");
      break;
    case "storyreel":
      result = await buzzFetch(ctx, r.base, `/api/v1/home?lang=id&tab=1`, "both");
      break;
    case "moboreels":
      result = await buzzFetch(ctx, r.base, `/api/v1/series?lang=id`, "code");
      break;
    case "raptdrama":
      result = await buzzFetch(ctx, r.base, `/api/raptdrama/trending`, "both");
      break;
    default:
      result = await uniformFetch(ctx, r, "trending", {});
      break;
  }
  if (!result.ok) {
    const err = errOf(result);
    return { status: err.kind, message: err.message, items: [], hasMore: false };
  }
  const items = toDramaList(result.data, slug);
  if (items.length === 0) {
    return {
      status: "api_error",
      message: `${r.info.name} tidak mengembalikan data drama saat ini.`,
      items: [],
      hasMore: false
    };
  }
  return { status: "ok", message: null, items, hasMore: false };
}
async function sectionsFromFeeds(ctx, r, feeds) {
  const results = await Promise.all(feeds.map((f) => buzzFetch(ctx, r.base, f.path, f.auth)));
  const sections = [];
  let firstFailure = null;
  for (let i = 0;i < feeds.length; i++) {
    const res = results[i];
    const feed = feeds[i];
    if (!res || !feed)
      continue;
    if (!res.ok) {
      if (!firstFailure)
        firstFailure = res;
      continue;
    }
    const items = toDramaList(res.data, r.info.slug);
    if (items.length > 0)
      sections.push({ title: feed.title, items });
  }
  if (sections.length === 0 && firstFailure) {
    return { ok: false, result: firstFailure };
  }
  return { ok: true, sections };
}
var GENRE_SCAN_PAGES = 5;
var GENRE_SCAN_BUDGET_MS = 20000;
var CATEGORY_SCAN_PAGES = 4;
function normalizeTagName(name) {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}
function itemGenreNames(item) {
  if (!item.genre)
    return [];
  return item.genre.split(",").map((s) => s.trim()).filter(Boolean);
}
async function fetchPinedramaCategories(ctx, r) {
  const cached = await readCatalogCache(ctx, "pinedrama:categories");
  if (cached && Array.isArray(cached.data) && cached.data.length > 0) {
    return { ok: true, list: cached.data };
  }
  const result = await buzzFetch(ctx, r.base, `/category?lang=id`, "code", {
    timeoutMs: 12000,
    maxRetries: 1
  });
  if (!result.ok)
    return { ok: false, result };
  const rec = asRecord(result.data);
  const rawList = rec && Array.isArray(rec.categories) ? rec.categories : [];
  const list = [];
  for (const c of rawList) {
    const cr = asRecord(c);
    if (!cr)
      continue;
    if (toNumber(cr.scene) !== 3)
      continue;
    const id = typeof cr.category_id === "string" ? cr.category_id : null;
    const name = firstString(cr, ["name", "category_name", "title", "label"]) ?? null;
    if (id && name)
      list.push({ id, name });
  }
  if (list.length === 0) {
    return {
      ok: false,
      result: {
        ok: false,
        kind: "api_error",
        message: "PineDrama tidak mengembalikan daftar kategori katalog."
      }
    };
  }
  await writeCatalogCache(ctx, "pinedrama:categories", list);
  return { ok: true, list };
}
async function fetchBrowsePageLive(ctx, provider, page) {
  const r = await resolveAdapter(ctx, provider);
  if ("error" in r) {
    return {
      status: "api_error",
      message: r.error,
      items: [],
      hasMore: false,
      totalCount: null
    };
  }
  const slug = r.info.slug;
  const fail = (result) => {
    const err = errOf(result);
    return {
      status: err.kind,
      message: err.message,
      items: [],
      hasMore: false,
      totalCount: null
    };
  };
  const done = (items, hasMore, total) => ({
    status: "ok",
    message: null,
    items,
    hasMore: items.length === 0 ? false : hasMore,
    totalCount: total
  });
  const emptyPage = {
    status: "ok",
    message: null,
    items: [],
    hasMore: false,
    totalCount: null
  };
  if (r.family === "idrama") {
    const w = await idramaBrowseCatalog(ctx, r, page);
    return {
      status: w.status,
      message: w.message,
      items: w.items,
      hasMore: w.hasMore,
      totalCount: w.totalCount
    };
  }
  if (r.family === "shortmax") {
    if (page > 1)
      return emptyPage;
    const result = await buzzFetch(ctx, r.base, `/api/v1/popular?lang=id&page=1`, "code");
    if (!result.ok)
      return fail(result);
    const items = toDramaList(result.data, slug);
    return done(items, false, items.length);
  }
  if (r.family === "goodshort") {
    const result = await buzzFetch(ctx, r.base, `/home?lang=in&channel=-1&page=${page}&size=24`, "code");
    if (!result.ok)
      return fail(result);
    const items = toDramaList(result.data, slug);
    const dataRec = asRecord(asRecord(result.data)?.data);
    const total = dataRec ? toNumber(dataRec.total) : null;
    const pages = dataRec ? toNumber(dataRec.pages) : null;
    const current = dataRec ? toNumber(dataRec.current) : null;
    return done(items, pages != null ? (current ?? page) < pages : items.length >= 24, total);
  }
  if (r.family === "netshort") {
    const result = await buzzFetch(ctx, r.base, `/api/home/${page}?lang=in`, "both");
    if (!result.ok)
      return fail(result);
    const items = toDramaList(result.data, slug);
    return done(items, items.length > 0, null);
  }
  if (r.family === "dramawave") {
    if (page > 1)
      return emptyPage;
    const [home, recommend] = await Promise.all([
      buzzFetch(ctx, r.base, `/api/home?lang=in`, "both"),
      buzzFetch(ctx, r.base, `/api/recommend?lang=in`, "both")
    ]);
    if (!home.ok && !recommend.ok) {
      return fail(!home.ok ? home : recommend);
    }
    const seen = new Set;
    const items = [];
    for (const res of [home, recommend]) {
      if (!res.ok)
        continue;
      for (const item of toDramaList(res.data, slug)) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          items.push(item);
        }
      }
    }
    return done(items, false, items.length);
  }
  if (r.family === "reelshort") {
    const result = await buzzFetch(ctx, r.base, `/shelf/2009269?page=${page}&limit=24&lang=in`, "both");
    if (!result.ok)
      return fail(result);
    const items = toDramaList(result.data, slug);
    const rec = asRecord(result.data);
    const finished = rec != null && (rec.is_finished === true || rec.is_finished === 1);
    return done(items, !finished && items.length > 0, null);
  }
  if (r.family === "flextv") {
    const result = await buzzFetch(ctx, r.base, `/api/drama/list?page=${page}`, "both");
    if (!result.ok)
      return fail(result);
    const items = toDramaList(result.data, slug);
    const meta = pageMeta(result.data);
    return done(items, meta.hasMore ?? items.length > 0, meta.total);
  }
  if (r.family === "pinedrama") {
    return fail({
      ok: false,
      kind: "api_error",
      message: "Katalog PineDrama sedang disiapkan. Coba lagi sebentar."
    });
  }
  if (r.family === "starshort") {
    if (page > 1)
      return emptyPage;
    const lists = await Promise.all([
      buzzFetch(ctx, r.base, `/api/starshort/content/trending?locale=in`, "code"),
      buzzFetch(ctx, r.base, `/api/starshort/content/hot?locale=in`, "code"),
      buzzFetch(ctx, r.base, `/api/starshort/content/latest?locale=in`, "code"),
      buzzFetch(ctx, r.base, `/api/starshort/content/recommended?locale=in`, "code")
    ]);
    const okLists = lists.filter((l) => l.ok);
    if (okLists.length === 0) {
      const firstBad = lists.find((l) => !l.ok);
      if (firstBad)
        return fail(firstBad);
    }
    const seen = new Set;
    const items = [];
    for (const l of okLists) {
      if (!l.ok)
        continue;
      for (const item of toDramaList(l.data, slug)) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          items.push(item);
        }
      }
    }
    return done(items, false, items.length);
  }
  if (r.family === "stardusttv") {
    const result = await buzzFetch(ctx, r.base, `/video/search?keyword=&page=${page}&page_size=24&lang=id_ID`, "both");
    if (!result.ok)
      return fail(result);
    const items = toDramaList(result.data, slug);
    const rec = asRecord(result.data);
    const total = rec ? toNumber(rec.total) : null;
    const lastPage = rec ? toNumber(rec.last_page) : null;
    return done(items, lastPage != null ? page < lastPage : items.length >= 24, total);
  }
  if (r.family === "reelbuzz") {
    const result = await buzzFetch(ctx, r.base, `/api/dramas?offset=${(page - 1) * 18}&limit=20`, "code");
    if (!result.ok)
      return fail(result);
    const items = toDramaList(result.data, slug);
    const rec = asRecord(result.data);
    const total = rec ? toNumber(rec.total) : null;
    const envHasMore = rec && typeof rec.hasMore === "boolean" ? rec.hasMore : null;
    return done(items, envHasMore ?? items.length >= 18, total);
  }
  if (BESPOKE_FAMILIES.has(r.family)) {
    const p = page;
    const paged = {
      melolo: {
        path: `/api/home?lang=id&offset=${(p - 1) * 18}`,
        auth: "code",
        pageSize: 18
      },
      fundrama: {
        path: `/api/fundrama/dramas?lang=id&page=${p}&limit=20`,
        auth: "code",
        pageSize: 20
      },
      microdrama: {
        path: `/api/microdrama/list?lang=id&page=${p}&limit=20`,
        auth: "code",
        pageSize: 20
      },
      dotdrama: {
        path: `/api/drama/list?lang=id&page=${p}&limit=18`,
        auth: "both",
        pageSize: 18
      },
      rapidtv: {
        path: `/api/drama/list?lang=id&page=${p}&limit=18`,
        auth: "both",
        pageSize: 18
      },
      freereels: {
        path: `/api/freereels/popular?page=${p}&lang=id`,
        auth: "both"
      },
      dramabite: { path: `/module?page=${p}&lang=id`, auth: "both" },
      serialplus: {
        path: `/api/home?lang=id&page=${p}`,
        auth: "code"
      },
      shortswave: {
        path: `/api/all?page=${p}&size=24&lang=id`,
        auth: "code",
        pageSize: 24
      },
      reelife: {
        path: `/api/v1/home?page=${p}&lang=id`,
        auth: "both"
      },
      topdrama: {
        path: `/dramas?page=${p}&size=20&lang=id`,
        auth: "xtoken",
        pageSize: 20
      },
      zebrashort: {
        path: `/dramas?page=${p}&pagesize=20`,
        auth: "xtoken",
        pageSize: 20
      },
      velolo: {
        path: `/home?lang=id&page=${p}&page_size=20`,
        auth: "both",
        pageSize: 20
      },
      vigloo: {
        path: `/api/dramas?limit=20&offset=${(p - 1) * 20}&lang=id`,
        auth: "xtoken",
        pageSize: 20
      },
      flickreels: {
        path: `/api/list?lang=en&page=${p}&page_size=12&category_id=0`,
        auth: "both",
        pageSize: 12
      },
      happyshort: {
        path: `/api/hs/home?page=${p}&size=20&lang=id`,
        auth: "both",
        pageSize: 20
      },
      raptdrama: {
        path: `/api/raptdrama/browse?page=${p}&limit=20`,
        auth: "both",
        pageSize: 20
      },
      flareflow: {
        path: `/api/class?lang=id&id=0&page=${p}&pageSize=15&sort=hot&order=desc`,
        auth: "code",
        pageSize: 15
      }
    };
    const spec = paged[r.family];
    if (spec) {
      const result = await buzzFetch(ctx, r.base, spec.path, spec.auth);
      if (!result.ok)
        return fail(result);
      const items = r.family === "cubetv" ? cubetvRowItems(result.data, slug) : toDramaList(result.data, slug);
      return done(items, spec.pageSize != null ? items.length >= spec.pageSize : items.length > 0, null);
    }
    if (r.family === "cubetv") {
      let moduleId = null;
      const home = await buzzFetch(ctx, r.base, `/api/home?lang=id&page=1`, "both");
      if (home.ok) {
        const rec = asRecord(home.data);
        const rows = rec && Array.isArray(rec.rows) ? rec.rows : [];
        let bestAllCount = -1;
        let bestAnyCount = -1;
        let bestAnyId = null;
        for (const row of rows) {
          const rr = asRecord(row);
          if (!rr || typeof rr.moduleid !== "string")
            continue;
          const name = typeof rr.moduleName === "string" ? rr.moduleName : "";
          const count = Array.isArray(rr.videos) ? rr.videos.length : 0;
          if (/semua|all/i.test(name) && count > bestAllCount) {
            bestAllCount = count;
            moduleId = rr.moduleid;
          }
          if (count > bestAnyCount) {
            bestAnyCount = count;
            bestAnyId = rr.moduleid;
          }
        }
        if (!moduleId)
          moduleId = bestAnyId;
      }
      if (moduleId) {
        const result = await buzzFetch(ctx, r.base, `/api/module?lang=id&moduleid=${encodeURIComponent(moduleId)}&page=${p}`, "both");
        if (!result.ok)
          return fail(result);
        const items = toDramaList(result.data, slug);
        const rec = asRecord(result.data);
        const total = rec ? toNumber(rec.total) : null;
        const rawCount = rec && Array.isArray(rec.rows) ? rec.rows.length : items.length;
        return done(items, total != null ? (p - 1) * 30 + rawCount < total : rawCount >= 30, total);
      }
      if (p > 1)
        return emptyPage;
      if (!home.ok)
        return fail(home);
      const items = cubetvRowItems(home.data, slug);
      return done(items, false, items.length);
    }
    const oneShot = {
      storyreel: { path: `/api/v1/home?lang=id&tab=1`, auth: "both" },
      moboreels: { path: `/api/v1/series?lang=id`, auth: "code" }
    };
    const shot = oneShot[r.family];
    if (shot) {
      if (p > 1)
        return emptyPage;
      const result = await buzzFetch(ctx, r.base, shot.path, shot.auth);
      if (!result.ok)
        return fail(result);
      const items = toDramaList(result.data, slug);
      return done(items, false, items.length);
    }
    return fail({
      ok: false,
      kind: "api_error",
      message: `Jelajahi belum tersedia untuk ${r.info.name}.`
    });
  }
  const result = await uniformFetch(ctx, r, "browse", {
    page: String(page)
  });
  if (!result.ok)
    return fail(result);
  const items = toDramaList(result.data, slug);
  const meta = pageMeta(result.data);
  return done(items, meta.hasMore ?? true, meta.total);
}
var HOME_THEMES = [
  {
    key: "ceo-dingin",
    title: "CEO Dingin",
    words: ["ceo"],
    keywords: ["CEO Dingin", "Istri CEO"]
  },
  {
    key: "balas-dendam",
    title: "Balas Dendam",
    words: ["dendam", "revenge"],
    keywords: ["Balas Dendam", "Dendam"]
  },
  {
    key: "reinkarnasi",
    title: "Reinkarnasi",
    words: [
      "reinkarnasi",
      "terlahir kembali",
      "lahir kembali",
      "reborn",
      "reincarnat"
    ],
    keywords: ["Terlahir Kembali", "Reinkarnasi"]
  },
  {
    key: "pernikahan-kontrak",
    title: "Pernikahan Kontrak",
    words: ["kontrak", "contract"],
    keywords: ["Istri Kontrak", "Pernikahan Kontrak"]
  }
];
function itemMatchesWords(item, words) {
  const hay = `${item.title} ${item.genre ?? ""}`.toLowerCase();
  return words.some((w) => hay.includes(w));
}
function dedupeItems(items) {
  const seen = new Set;
  const out = [];
  for (const item of items) {
    const key = `${item.provider}:${item.id}`;
    if (seen.has(key))
      continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
async function fetchBrowsePool(ctx, provider, pages) {
  const results = await Promise.all(Array.from({ length: pages }, (_, i) => withCatalogCache(ctx, `browse:${provider.toLowerCase()}:${i + 1}`, false, () => fetchBrowsePageLive(ctx, provider, i + 1)).catch(() => null)));
  const items = [];
  for (const page of results) {
    if (page && page.status === "ok")
      items.push(...page.items);
  }
  return dedupeItems(items);
}
async function searchFiltered(ctx, r, keyword, words) {
  try {
    const result = await fetchSearch(ctx, r, keyword, 1, {
      timeoutMs: 15000,
      maxRetries: 0,
      fast: true
    });
    if (!result.ok)
      return [];
    return toDramaList(result.data, r.info.slug).filter((item) => itemMatchesWords(item, words));
  } catch {
    return [];
  }
}
function normalizeTitle(title) {
  return title.toLowerCase().replace(/\(sulih suara\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
async function findAlternateByTitle(ctx, title, excludeSlug, cacheKey) {
  const hit = await readCatalogCache(ctx, cacheKey);
  if (hit && Date.now() - hit.at < CATALOG_CACHE_TTL_MS) {
    return hit.data.alternate;
  }
  const candidates = [
    "dramabox",
    "melolo",
    "netshort",
    "fundrama",
    "shortmax",
    "reelshort",
    "flextv",
    "pinedrama"
  ].filter((slug) => slug !== excludeSlug);
  const wanted = normalizeTitle(title);
  let found = null;
  await Promise.all(candidates.map(async (slug) => {
    if (found)
      return;
    try {
      const r = await resolveAdapter(ctx, slug);
      if ("error" in r)
        return;
      const result = await fetchSearch(ctx, r, title, 1, {
        timeoutMs: 12000,
        maxRetries: 0,
        fast: true
      });
      if (!result.ok)
        return;
      const match = toDramaList(result.data, slug).find((item) => normalizeTitle(item.title) === wanted && (item.episodes == null || item.episodes > 1));
      if (match && !found) {
        found = {
          provider: slug,
          name: r.info.name,
          dramaId: match.id,
          title: match.title,
          cover: match.cover,
          episodes: match.episodes
        };
      }
    } catch {}
  }));
  await writeCatalogCache(ctx, cacheKey, { status: "ok", alternate: found });
  return found;
}
var Actions = {
  getApiSettings: defineAction({
    description: "ADMIN ONLY: reports whether a DramaBuzz key is connected (masked preview only) for the API settings section of the admin page. Requires the admin token.",
    request: object({ adminToken: string2().min(1).max(200) }),
    response: object({
      connected: boolean2(),
      keyPreview: string2().nullable()
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const key = await getApiKey(ctx);
      return {
        connected: key != null,
        keyPreview: key ? `\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022${key.slice(-4)}` : null
      };
    }
  }),
  saveApiKey: defineAction({
    description: "ADMIN ONLY: stores the owner's DramaBuzz key server-side so catalog actions can call the provider APIs. Requires the admin token.",
    request: object({
      apiKey: string2().trim().min(8).max(300),
      adminToken: string2().min(1).max(200)
    }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db();
      await db.insert(settings).values({ key: "dracin_api_key", value: args.apiKey }).onConflictDoUpdate({
        target: settings.key,
        set: { value: args.apiKey }
      });
      await clearCatalogCache(ctx);
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  removeApiKey: defineAction({
    description: "ADMIN ONLY: removes the stored DramaBuzz key, disconnecting the catalog. Requires the admin token.",
    request: object({ adminToken: string2().min(1).max(200) }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db();
      await db.delete(settings).where(eq(settings.key, "dracin_api_key"));
      await clearCatalogCache(ctx);
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  testApiConnection: defineAction({
    description: "ADMIN ONLY: calls the DramaBuzz status endpoint with the stored key and reports how many platforms are active. Requires the admin token.",
    request: object({ adminToken: string2().min(1).max(200) }),
    response: object({
      status: catalogStatus,
      message: string2().nullable(),
      onlineCount: number2().nullable(),
      totalProviders: number2().nullable()
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const dir = await fetchDirectory(ctx, { fresh: true });
      if (!dir.ok) {
        return {
          status: dir.kind,
          message: dir.message,
          onlineCount: null,
          totalProviders: null
        };
      }
      const active = dir.providers.filter((p) => p.status === "active").length;
      return {
        status: "ok",
        message: "Koneksi ke DramaBuzz berhasil.",
        onlineCount: active,
        totalProviders: dir.providers.length
      };
    }
  }),
  getProviders: defineAction({
    description: "Lists every DramaBuzz platform from the live /api/status directory (slug, display name, status, capability tier, total catalog title count) for the provider picker \u2014 all platforms, including maintenance ones, sorted so playable providers come first, then catalog-only, then broken, then maintenance/coming. totalCount is the verified catalog total (see PROVIDER_TOTAL_TITLES); null when the provider's total cannot be determined, with totalApprox true for the rotating FreeReels window (~25).",
    request: object({}),
    response: object({
      status: catalogStatus,
      message: string2().nullable(),
      stale: boolean2(),
      providers: array(object({
        slug: string2(),
        name: string2(),
        status: string2(),
        capability: string2(),
        totalCount: number2().nullable(),
        totalApprox: boolean2()
      }))
    }),
    async handler(ctx) {
      const dir = await fetchDirectory(ctx);
      if (!dir.ok) {
        return {
          status: dir.kind,
          message: dir.message,
          stale: false,
          providers: []
        };
      }
      const providers = dir.providers.map((p) => {
        const known = PROVIDER_TOTAL_TITLES[p.slug];
        return {
          slug: p.slug,
          name: p.name,
          status: p.status,
          capability: providerCapability(p),
          totalCount: known ? known.total : null,
          totalApprox: known ? known.approx : false
        };
      }).sort((a, b) => {
        const tier = (CAPABILITY_ORDER[a.capability] ?? 0) - (CAPABILITY_ORDER[b.capability] ?? 0);
        return tier !== 0 ? tier : a.name.localeCompare(b.name);
      });
      return {
        status: "ok",
        message: null,
        stale: dir.stale,
        providers
      };
    }
  }),
  getHomeFeed: defineAction({
    description: "Returns the homepage feed (trending/popular/new sections) for one provider: fresh server cache (15 min) when available, a live DramaBuzz fetch otherwise, and the last stored copy marked stale when the provider is unreachable.",
    request: object({
      provider: string2().min(1).max(40),
      page: number2().int().min(1).max(50).default(1),
      forceRefresh: boolean2().default(false)
    }),
    response: homeResponse,
    async handler(ctx, args) {
      const live = async () => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return { status: "api_error", message: r.error, sections: [] };
        }
        const name = r.info.name;
        const slug = r.info.slug;
        const emptyMsg = r.family === "velolo" ? `${name} tidak mengembalikan data drama untuk kunci akses ini: server Velolo menjawab kosong (null) di semua endpoint katalog resminya, jadi belum ada film yang bisa ditampilkan dari provider ini.` : `${name} tidak mengembalikan data drama saat ini.`;
        const sections = [];
        const fail = (result) => {
          const err = errOf(result);
          return { status: err.kind, message: err.message, sections: [] };
        };
        if (r.family === "shortmax") {
          const feeds = [
            { title: "Populer", path: `/api/v1/popular?lang=id&page=${args.page}` },
            { title: "Baru Rilis", path: `/api/v1/new?lang=id&page=${args.page}` },
            { title: "Sedang Hot", path: `/api/v1/hot?lang=id&page=${args.page}` }
          ];
          const results = await Promise.all(feeds.map((f) => buzzFetch(ctx, r.base, f.path, "code")));
          if (results.every((x) => !x.ok)) {
            const first = results[0];
            return first ? fail(first) : { status: "api_error", message: emptyMsg, sections: [] };
          }
          for (let i = 0;i < feeds.length; i++) {
            const res = results[i];
            const feed = feeds[i];
            if (!res || !res.ok || !feed)
              continue;
            const items = toDramaList(res.data, slug);
            if (items.length > 0)
              sections.push({ title: feed.title, items });
          }
        } else if (r.family === "goodshort") {
          const result = await buzzFetch(ctx, r.base, `/home?lang=in&channel=-1&page=${args.page}&size=24`, "code");
          if (!result.ok)
            return fail(result);
          const items = toDramaList(result.data, slug);
          if (items.length > 0) {
            sections.push({
              title: args.page > 1 ? `Jelajahi \xB7 Halaman ${args.page}` : `Baru di ${name}`,
              items
            });
          }
        } else if (r.family === "netshort") {
          const result = await buzzFetch(ctx, r.base, `/api/home/${args.page}?lang=in`, "both");
          if (!result.ok)
            return fail(result);
          const rec = asRecord(result.data);
          const inner = rec ? asRecord(rec.data) : null;
          const title = inner && typeof inner.contentName === "string" ? inner.contentName : `Baru di ${name}`;
          const items = toDramaList(result.data, slug);
          if (items.length > 0)
            sections.push({ title, items });
        } else if (r.family === "dramawave") {
          const [home, recommend] = await Promise.all([
            buzzFetch(ctx, r.base, `/api/home?lang=in`, "both"),
            buzzFetch(ctx, r.base, `/api/recommend?lang=in`, "both")
          ]);
          if (!home.ok && !recommend.ok) {
            return fail(!home.ok ? home : recommend);
          }
          if (home.ok) {
            const items = toDramaList(home.data, slug);
            if (items.length > 0) {
              sections.push({ title: `Baru di ${name}`, items });
            }
          }
          if (recommend.ok) {
            const items = toDramaList(recommend.data, slug);
            if (items.length > 0) {
              sections.push({ title: "Rekomendasi", items });
            }
          }
        } else if (r.family === "reelshort") {
          const [trending, home] = await Promise.all([
            buzzFetch(ctx, r.base, `/trending?lang=in`, "both"),
            buzzFetch(ctx, r.base, `/home?lang=in`, "both")
          ]);
          if (!trending.ok && !home.ok) {
            return fail(!trending.ok ? trending : home);
          }
          if (trending.ok) {
            const items = toDramaList(trending.data, slug);
            if (items.length > 0)
              sections.push({ title: "Trending", items });
          }
          if (home.ok) {
            const items = toDramaList(home.data, slug);
            if (items.length > 0) {
              sections.push({ title: `Baru di ${name}`, items });
            }
          }
        } else if (r.family === "flextv") {
          const feeds = [
            { title: "Populer", path: "/api/drama/popular" },
            { title: "Terbaru", path: "/api/drama/newest" },
            { title: `Baru di ${name}`, path: "/api/drama/home" }
          ];
          const results = await Promise.all(feeds.map((f) => buzzFetch(ctx, r.base, f.path, "both")));
          if (results.every((x) => !x.ok)) {
            const first = results[0];
            return first ? fail(first) : { status: "api_error", message: emptyMsg, sections: [] };
          }
          for (let i = 0;i < feeds.length; i++) {
            const res = results[i];
            const feed = feeds[i];
            if (!res || !res.ok || !feed)
              continue;
            const items = toDramaList(res.data, slug);
            if (items.length > 0)
              sections.push({ title: feed.title, items });
          }
        } else if (r.family === "pinedrama") {
          const [trending, all] = await Promise.all([
            buzzFetch(ctx, r.base, `/home?scene=2&count=15&page=1&lang=id`, "code"),
            buzzFetch(ctx, r.base, `/home?scene=1&count=15&page=${args.page}&lang=id`, "code")
          ]);
          if (!trending.ok && !all.ok) {
            return fail(!trending.ok ? trending : all);
          }
          if (trending.ok) {
            const items = toDramaList(trending.data, slug);
            if (items.length > 0)
              sections.push({ title: "Trending", items });
          }
          if (all.ok) {
            const items = toDramaList(all.data, slug);
            if (items.length > 0) {
              sections.push({
                title: args.page > 1 ? `Jelajahi \xB7 Halaman ${args.page}` : `Baru di ${name}`,
                items
              });
            }
          }
        } else if (r.family === "idrama") {
          const result = await idramaFetch(ctx, r, `/hot?lang=id`);
          if (!result.ok)
            return fail(result);
          await stashIdramaRecords(ctx, result.data);
          const rec = asRecord(result.data);
          const lists = [
            { title: "Sedang Tren", key: "hot_drama_list" },
            { title: `Baru di ${name}`, key: "new_drama_list" },
            { title: "Rekomendasi", key: "recommend_plays" }
          ];
          for (const l of lists) {
            const items = rec ? toDramaList(rec[l.key], slug) : [];
            if (items.length > 0)
              sections.push({ title: l.title, items });
          }
        } else if (r.family === "cubetv") {
          const result = await buzzFetch(ctx, r.base, `/api/home?lang=id&page=${args.page}`, "both");
          if (!result.ok)
            return fail(result);
          sections.push(...cubetvRowSections(result.data, slug));
        } else if (r.family === "dramabite") {
          const [home, module] = await Promise.all([
            buzzFetch(ctx, r.base, `/home?lang=id`, "both"),
            buzzFetch(ctx, r.base, `/module?page=${args.page}&lang=id`, "both")
          ]);
          if (!home.ok && !module.ok) {
            return fail(!home.ok ? home : module);
          }
          if (home.ok) {
            sections.push(...dramabiteHomeSections(home.data, slug));
          }
          if (module.ok) {
            const items = toDramaList(module.data, slug);
            if (items.length > 0) {
              sections.push({ title: "Rekomendasi", items });
            }
          }
        } else if (BESPOKE_FAMILIES.has(r.family)) {
          const p = args.page;
          const feedSets = {
            melolo: [
              {
                title: "Trending",
                path: `/api/home?lang=id&offset=${(p - 1) * 36}`,
                auth: "code"
              },
              {
                title: `Baru di ${name}`,
                path: `/api/home?lang=id&offset=${(p - 1) * 36 + 18}`,
                auth: "code"
              }
            ],
            starshort: [
              { title: "Trending", path: `/api/starshort/content/trending?locale=id`, auth: "code" },
              { title: "Sedang Hot", path: `/api/starshort/content/hot?locale=id`, auth: "code" },
              { title: `Baru di ${name}`, path: `/api/starshort/content/latest?locale=id&p=${p}`, auth: "code" },
              { title: "Rekomendasi", path: `/api/starshort/content/recommended?locale=id`, auth: "code" }
            ],
            freereels: [
              { title: "Untukmu", path: `/api/freereels/foryou?page=${p}&lang=id`, auth: "both" },
              { title: "Populer", path: `/api/freereels/popular?page=1&lang=id`, auth: "both" },
              { title: `Baru di ${name}`, path: `/api/freereels/new?page=1&lang=id`, auth: "both" }
            ],
            fundrama: [
              { title: `Baru di ${name}`, path: `/api/fundrama/dramas?lang=id&page=${p}&limit=20`, auth: "code" }
            ],
            microdrama: [
              { title: `Baru di ${name}`, path: `/api/microdrama/list?lang=id&page=${p}&limit=20`, auth: "code" }
            ],
            dotdrama: [
              { title: `Baru di ${name}`, path: `/api/drama/list?lang=id&page=${p}&limit=18`, auth: "both" },
              { title: "Pilihan Editor", path: `/api/collections?lang=id`, auth: "both" }
            ],
            rapidtv: [
              { title: `Baru di ${name}`, path: `/api/drama/list?lang=id&page=${p}&limit=18`, auth: "both" }
            ],
            flareflow: [
              { title: "Trending", path: `/api/trending?lang=id`, auth: "code" },
              { title: "Populer", path: `/api/popular?lang=id`, auth: "code" },
              { title: `Baru di ${name}`, path: `/api/home?lang=id`, auth: "code" }
            ],
            serialplus: [
              { title: "Populer", path: `/api/home?lang=id&page=${p}`, auth: "code" },
              { title: `Baru di ${name}`, path: `/api/latest?lang=id&page=${p}`, auth: "code" }
            ],
            shortswave: [
              { title: `Baru di ${name}`, path: `/api/home?page=${p}&lang=id`, auth: "code" }
            ],
            reelife: [
              { title: `Baru di ${name}`, path: `/api/v1/home?page=${p}&lang=id`, auth: "both" },
              { title: "Peringkat Trending", path: `/api/v1/rank?type=trending&lang=id`, auth: "both" }
            ],
            topdrama: [
              { title: `Baru di ${name}`, path: `/dramas?page=${p}&size=20&lang=id`, auth: "xtoken" }
            ],
            zebrashort: [
              { title: "Trending", path: `/dramas/top?pagesize=20`, auth: "xtoken" },
              { title: `Baru di ${name}`, path: `/dramas?page=${p}&pagesize=20`, auth: "xtoken" }
            ],
            velolo: [
              { title: "Sedang Hot", path: `/hot?lang=id`, auth: "both" },
              { title: `Baru di ${name}`, path: `/new?lang=id&page=${p}&page_size=20`, auth: "both" }
            ],
            vigloo: [
              { title: `Baru di ${name}`, path: `/api/dramas?limit=20&offset=${(p - 1) * 20}&lang=id`, auth: "xtoken" },
              { title: "Populer", path: `/api/browse/programs?sortType=POPULAR&limit=20&lang=id`, auth: "xtoken" }
            ],
            flickreels: [
              { title: `Baru di ${name}`, path: `/api/home?lang=en&page=${p}`, auth: "both" },
              { title: "Trending", path: `/trending?lang=en`, auth: "both" }
            ],
            reelbuzz: [
              { title: `Baru di ${name}`, path: `/api/dramas?offset=${(p - 1) * 20}&limit=20`, auth: "code" }
            ],
            happyshort: [
              { title: `Baru di ${name}`, path: `/api/hs/home?page=${p}&size=20&lang=id`, auth: "both" },
              { title: "Untukmu", path: `/api/hs/foryou?lang=id`, auth: "both" }
            ],
            stardusttv: [
              { title: "Sedang Hot", path: `/video/hot-list?page=${p}&page_size=20&lang=id_ID`, auth: "both" }
            ],
            storyreel: [
              { title: `Baru di ${name}`, path: `/api/v1/home?lang=id&tab=1`, auth: "both" },
              { title: "Untukmu", path: `/api/v1/foryou?lang=id&page=${p}`, auth: "both" }
            ],
            moboreels: [
              { title: `Baru di ${name}`, path: `/api/v1/series?lang=id`, auth: "code" }
            ],
            raptdrama: [
              { title: "Trending", path: `/api/raptdrama/trending`, auth: "both" },
              { title: `Baru di ${name}`, path: `/api/raptdrama/new`, auth: "both" },
              { title: "Pilihan", path: `/api/raptdrama/featured`, auth: "both" }
            ]
          };
          const feeds = feedSets[r.family];
          if (!feeds) {
            return {
              status: "api_error",
              message: emptyMsg,
              sections: []
            };
          }
          const built = await sectionsFromFeeds(ctx, r, feeds);
          if (!built.ok)
            return fail(built.result);
          sections.push(...built.sections);
        } else {
          const [trending, browse] = await Promise.all([
            uniformFetch(ctx, r, "trending", {}),
            uniformFetch(ctx, r, "browse", { page: String(args.page) })
          ]);
          if (!trending.ok && !browse.ok) {
            return fail(!trending.ok ? trending : browse);
          }
          if (trending.ok) {
            const items = toDramaList(trending.data, slug);
            if (items.length > 0)
              sections.push({ title: "Trending", items });
          }
          if (browse.ok) {
            const items = toDramaList(browse.data, slug);
            if (items.length > 0) {
              sections.push({
                title: args.page > 1 ? `Jelajahi \xB7 Halaman ${args.page}` : `Baru di ${name}`,
                items
              });
            }
          }
        }
        if (sections.length === 0) {
          return { status: "api_error", message: emptyMsg, sections: [] };
        }
        return { status: "ok", message: null, sections };
      };
      return withCatalogCache(ctx, `home:${args.provider.toLowerCase()}:${args.page}`, args.forceRefresh, live);
    }
  }),
  getHomeHighlights: defineAction({
    description: "Returns one provider's fastest single list (trending/popular) so the home screen can paint posters immediately while the full feed loads; same 15-minute server cache and stale fallback as the other catalog reads.",
    request: object({
      provider: string2().min(1).max(40),
      forceRefresh: boolean2().default(false)
    }),
    response: listResponse,
    async handler(ctx, args) {
      return withCatalogCache(ctx, `highlights:${args.provider.toLowerCase()}`, args.forceRefresh, () => fetchHighlightsLive(ctx, args.provider));
    }
  }),
  getThemedCollections: defineAction({
    description: "Returns the home Koleksi Bertema rails (CEO Dingin, Balas Dendam, Reinkarnasi, Pernikahan Kontrak) for one provider: real titles matched on the provider's own genre tags (first catalog pages) plus title-word searches filtered to the theme, through the 15-minute server catalog cache with stale fallback.",
    request: object({
      provider: string2().min(1).max(40),
      forceRefresh: boolean2().default(false)
    }),
    response: themedResponse,
    async handler(ctx, args) {
      const live = async () => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return { status: "api_error", message: r.error, collections: [] };
        }
        const [pool, ...searches] = await Promise.all([
          fetchBrowsePool(ctx, r.info.slug, 3),
          ...HOME_THEMES.flatMap((theme) => theme.keywords.map((keyword) => searchFiltered(ctx, r, keyword, theme.words)))
        ]);
        const collections = HOME_THEMES.map((theme, tIdx) => {
          const fromPool = pool.filter((item) => itemMatchesWords(item, theme.words));
          const fromSearch = searches.slice(tIdx * 2, tIdx * 2 + 2).flat();
          return {
            key: theme.key,
            title: theme.title,
            items: dedupeItems([...fromSearch, ...fromPool]).slice(0, 12)
          };
        });
        if (collections.every((c) => c.items.length === 0)) {
          return {
            status: "api_error",
            message: `Koleksi bertema belum tersedia dari ${r.info.name} saat ini.`,
            collections: []
          };
        }
        return { status: "ok", message: null, collections };
      };
      return withCatalogCache(ctx, `themed:${args.provider.toLowerCase()}`, args.forceRefresh, live);
    }
  }),
  getRecommendations: defineAction({
    description: "Returns Rekomendasi Untukmu for one provider: titles matched to the story themes in the viewer's own watch history and favorites (basedOn names the seed titles used); empty items with empty basedOn when nothing has been watched or favorited yet. Through the 15-minute server catalog cache keyed by the seed set, with stale fallback.",
    request: object({
      provider: string2().min(1).max(40),
      forceRefresh: boolean2().default(false)
    }),
    response: recommendationsResponse,
    async handler(ctx, args) {
      const db = ctx.db();
      const [historyRows, favoriteRows] = await Promise.all([
        db.select().from(history).orderBy(desc(history.updatedAt)).limit(8),
        db.select().from(favorites).orderBy(desc(favorites.id)).limit(8)
      ]);
      const seeds = [
        ...historyRows.map((h) => ({
          provider: h.provider,
          dramaId: h.dramaId,
          title: h.title
        })),
        ...favoriteRows.map((f) => ({
          provider: f.provider,
          dramaId: f.dramaId,
          title: f.title
        }))
      ];
      if (seeds.length === 0) {
        return {
          status: "ok",
          message: null,
          items: [],
          basedOn: [],
          stale: false,
          cachedAt: null
        };
      }
      const themeWords = [
        { word: "ceo", keyword: "Istri CEO", count: 0 },
        { word: "dendam", keyword: "Balas Dendam", count: 0 },
        { word: "kontrak", keyword: "Istri Kontrak", count: 0 },
        { word: "reinkarnasi", keyword: "Reinkarnasi", count: 0 },
        { word: "terlahir kembali", keyword: "Terlahir Kembali", count: 0 },
        { word: "istri", keyword: "Istriku", count: 0 },
        { word: "suami", keyword: "Suamiku", count: 0 },
        { word: "cinta", keyword: "Cinta Terlarang", count: 0 },
        { word: "nikah", keyword: "Nikah Kontrak", count: 0 },
        { word: "mafia", keyword: "Mafia", count: 0 },
        { word: "raja", keyword: "Raja Naga", count: 0 },
        { word: "putri", keyword: "Putri", count: 0 },
        { word: "bos", keyword: "Bos Besar", count: 0 },
        { word: "kaya", keyword: "Orang Kaya", count: 0 },
        { word: "hamil", keyword: "Hamil", count: 0 },
        { word: "cerai", keyword: "Diceraikan", count: 0 }
      ];
      for (const seed of seeds) {
        const t = seed.title.toLowerCase();
        for (const tw of themeWords) {
          if (t.includes(tw.word))
            tw.count += 1;
        }
      }
      const topWords = themeWords.filter((tw) => tw.count > 0).sort((a, b) => b.count - a.count).slice(0, 3);
      const basedOn = [...new Set(seeds.map((s) => s.title))].slice(0, 3);
      const seedKeys = new Set(seeds.map((s) => `${s.provider}:${s.dramaId}`));
      const seedTitles = new Set(seeds.map((s) => normalizeTitle(s.title)));
      const signature = await sha256Hex(seeds.map((s) => `${s.provider}:${s.dramaId}`).join("|"));
      const live = async () => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return {
            status: "api_error",
            message: r.error,
            items: [],
            basedOn
          };
        }
        if (topWords.length === 0) {
          return { status: "ok", message: null, items: [], basedOn };
        }
        const words = topWords.map((tw) => tw.word);
        const [pool, ...searches] = await Promise.all([
          fetchBrowsePool(ctx, r.info.slug, 4),
          ...topWords.map((tw) => searchFiltered(ctx, r, tw.keyword, [tw.word]))
        ]);
        const scored = dedupeItems([...searches.flat(), ...pool]).filter((item) => !seedKeys.has(`${item.provider}:${item.id}`) && !seedTitles.has(normalizeTitle(item.title)) && itemMatchesWords(item, words)).map((item) => ({
          item,
          score: words.filter((w) => itemMatchesWords(item, [w])).length
        })).sort((a, b) => b.score - a.score || (b.item.rating ?? 0) - (a.item.rating ?? 0)).slice(0, 12).map((s) => s.item);
        return { status: "ok", message: null, items: scored, basedOn };
      };
      return withCatalogCache(ctx, `reco:${args.provider.toLowerCase()}:${signature.slice(0, 16)}`, args.forceRefresh, live);
    }
  }),
  searchDramas: defineAction({
    description: "Searches dramas by keyword on one provider, through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: object({
      provider: string2().min(1).max(40),
      keyword: string2().trim().min(1).max(100),
      page: number2().int().min(1).max(50).default(1),
      forceRefresh: boolean2().default(false)
    }),
    response: listResponse,
    async handler(ctx, args) {
      const live = async () => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return {
            status: "api_error",
            message: r.error,
            items: [],
            hasMore: false
          };
        }
        const result = await fetchSearch(ctx, r, args.keyword, args.page);
        if (!result.ok) {
          return {
            status: result.kind,
            message: result.message,
            items: [],
            hasMore: false
          };
        }
        return {
          status: "ok",
          message: null,
          items: toDramaList(result.data, r.info.slug),
          hasMore: false
        };
      };
      return withCatalogCache(ctx, `search:${args.provider.toLowerCase()}:${args.keyword.toLowerCase()}:${args.page}`, args.forceRefresh, live);
    }
  }),
  browseCatalog: defineAction({
    description: "Returns one page of a provider's FULL catalog for the Jelajahi/Semua Film page (hasMore plus the catalog's total title count when the provider reports it), through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: object({
      provider: string2().min(1).max(40),
      page: number2().int().min(1).max(500).default(1),
      forceRefresh: boolean2().default(false)
    }),
    response: browseResponse,
    async handler(ctx, args) {
      const resolved = await resolveAdapter(ctx, args.provider);
      if (!("error" in resolved) && resolved.family === "pinedrama") {
        return pinedramaBrowseCatalog(ctx, resolved, args.page);
      }
      if (!("error" in resolved) && resolved.family === "idrama") {
        return idramaBrowseCatalog(ctx, resolved, args.page);
      }
      const live = () => fetchBrowsePageLive(ctx, args.provider, args.page);
      return withCatalogCache(ctx, `browse:${args.provider.toLowerCase()}:${args.page}`, args.forceRefresh, live);
    }
  }),
  searchAllProviders: defineAction({
    description: "Searches one keyword across ALL active DramaBuzz providers at once and returns the results grouped per provider (each failing provider's own error stays inside its group), through the 15-minute server catalog cache with the last stored copy (stale) served when no provider responds.",
    request: object({
      keyword: string2().trim().min(1).max(100),
      forceRefresh: boolean2().default(false)
    }),
    response: searchAllResponse,
    async handler(ctx, args) {
      const live = async () => {
        const dir = await fetchDirectory(ctx);
        if (!dir.ok) {
          return {
            status: dir.kind,
            message: dir.message,
            totalResults: 0,
            groups: []
          };
        }
        const groups = dir.providers.map(() => null);
        await Promise.all(dir.providers.map(async (info, idx) => {
          const inactive = inactiveMessage(info);
          if (inactive) {
            groups[idx] = {
              provider: info.slug,
              name: info.name,
              status: "api_error",
              message: inactive,
              items: []
            };
            return;
          }
          const r = await resolveAdapter(ctx, info.slug);
          if ("error" in r) {
            groups[idx] = {
              provider: info.slug,
              name: info.name,
              status: "api_error",
              message: r.error,
              items: []
            };
            return;
          }
          const result = await fetchSearch(ctx, r, args.keyword, 1, {
            timeoutMs: 15000,
            maxRetries: 1,
            fast: true
          });
          if (!result.ok) {
            groups[idx] = {
              provider: info.slug,
              name: info.name,
              status: result.kind,
              message: result.message,
              items: []
            };
            return;
          }
          groups[idx] = {
            provider: info.slug,
            name: info.name,
            status: "ok",
            message: null,
            items: toDramaList(result.data, info.slug).slice(0, 24)
          };
        }));
        const settled = groups.filter((g) => g != null);
        const withItems = settled.filter((g) => g.items.length > 0);
        const rest = settled.filter((g) => g.items.length === 0);
        const ordered = [...withItems, ...rest];
        const totalResults = ordered.reduce((n, g) => n + g.items.length, 0);
        const anyOk = settled.some((g) => g.status === "ok");
        return {
          status: anyOk ? "ok" : "api_error",
          message: anyOk ? null : "Tidak ada provider yang merespons pencarian ini. Coba lagi sebentar.",
          totalResults,
          groups: ordered
        };
      };
      return withCatalogCache(ctx, `searchall:${args.keyword.toLowerCase()}`, args.forceRefresh, live);
    }
  }),
  getCategories: defineAction({
    description: "Lists the genre categories that actually exist in one provider's catalog: PineDrama answers with its own native category list; every other provider's list is counted from the tags on its real catalog pages (the same pages Jelajahi pages through), so a shown category always has videos behind it. Through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: object({
      provider: string2().min(1).max(40),
      forceRefresh: boolean2().default(false)
    }),
    response: categoriesResponse,
    async handler(ctx, args) {
      const live = async () => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return { status: "api_error", message: r.error, categories: [] };
        }
        if (r.family === "pinedrama") {
          const cats = await fetchPinedramaCategories(ctx, r);
          if (!cats.ok) {
            const err = errOf(cats.result);
            return { status: err.kind, message: err.message, categories: [] };
          }
          return {
            status: "ok",
            message: null,
            categories: cats.list.map((c) => ({ name: c.name, count: null }))
          };
        }
        const counts = new Map;
        let firstError = null;
        for (let p = 1;p <= CATEGORY_SCAN_PAGES; p++) {
          const page = await withCatalogCache(ctx, `browse:${r.info.slug}:${p}`, false, () => fetchBrowsePageLive(ctx, r.info.slug, p));
          if (page.status !== "ok") {
            if (p === 1)
              firstError = { kind: page.status, message: page.message };
            break;
          }
          for (const item of page.items) {
            for (const name of itemGenreNames(item)) {
              const key = normalizeTagName(name);
              const entry = counts.get(key);
              if (entry)
                entry.count += 1;
              else
                counts.set(key, { name, count: 1 });
            }
          }
          if (!page.hasMore)
            break;
        }
        if (counts.size === 0 && firstError) {
          return {
            status: firstError.kind,
            message: firstError.message,
            categories: []
          };
        }
        const categories = [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 40);
        return { status: "ok", message: null, categories };
      };
      return withCatalogCache(ctx, `categories:${args.provider.toLowerCase()}`, args.forceRefresh, live);
    }
  }),
  browseGenre: defineAction({
    description: "Browses one genre/category inside ONE provider and returns the matching videos: PineDrama pages its own native category endpoint; every other provider is filtered from its real catalog pages (the same pages Jelajahi uses) by the tags on each title, deduplicated by id. Page N scans the next chunk of catalog pages, so Muat Lebih Banyak keeps finding matches deeper in the catalog. Through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: object({
      provider: string2().min(1).max(40),
      genre: string2().min(1).max(60),
      page: number2().int().min(1).max(200).default(1),
      forceRefresh: boolean2().default(false)
    }),
    response: listResponse,
    async handler(ctx, args) {
      const live = async () => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return {
            status: "api_error",
            message: r.error,
            items: [],
            hasMore: false
          };
        }
        const wanted = normalizeTagName(args.genre);
        if (r.family === "pinedrama") {
          const cats = await fetchPinedramaCategories(ctx, r);
          if (!cats.ok) {
            const err = errOf(cats.result);
            return {
              status: err.kind,
              message: err.message,
              items: [],
              hasMore: false
            };
          }
          const cat = cats.list.find((c) => normalizeTagName(c.name) === wanted);
          if (!cat) {
            return {
              status: "ok",
              message: null,
              items: [],
              hasMore: false
            };
          }
          const result = await buzzFetch(ctx, r.base, `/category?id=${encodeURIComponent(cat.id)}&count=20&page=${args.page}&lang=id`, "code", { timeoutMs: 12000, maxRetries: 1 });
          if (!result.ok) {
            const err = errOf(result);
            return {
              status: err.kind,
              message: err.message,
              items: [],
              hasMore: false
            };
          }
          const items = toDramaList(result.data, r.info.slug);
          const rec = asRecord(result.data);
          return {
            status: "ok",
            message: null,
            items,
            hasMore: rec != null && rec.has_more === true && items.length > 0
          };
        }
        const matches = [];
        const seen = new Set;
        let exhausted = false;
        let firstError = null;
        const startedAt = Date.now();
        const firstPage = (args.page - 1) * GENRE_SCAN_PAGES + 1;
        for (let p = firstPage;p < firstPage + GENRE_SCAN_PAGES; p++) {
          const page = await withCatalogCache(ctx, `browse:${r.info.slug}:${p}`, false, () => fetchBrowsePageLive(ctx, r.info.slug, p));
          if (page.status !== "ok") {
            if (matches.length === 0) {
              firstError = { kind: page.status, message: page.message };
            }
            break;
          }
          for (const item of page.items) {
            if (seen.has(item.id))
              continue;
            if (itemGenreNames(item).some((n) => normalizeTagName(n) === wanted)) {
              seen.add(item.id);
              matches.push(item);
            }
          }
          if (!page.hasMore) {
            exhausted = true;
            break;
          }
          if (Date.now() - startedAt > GENRE_SCAN_BUDGET_MS)
            break;
        }
        if (matches.length === 0 && firstError) {
          return {
            status: firstError.kind,
            message: firstError.message,
            items: [],
            hasMore: false
          };
        }
        return {
          status: "ok",
          message: null,
          items: matches,
          hasMore: !exhausted
        };
      };
      return withCatalogCache(ctx, `genre:${args.provider.toLowerCase()}:${args.genre.toLowerCase()}:${args.page}`, args.forceRefresh, live);
    }
  }),
  getDramaDetail: defineAction({
    description: "Fetches one drama's full detail (synopsis, genre, episode count) from its DramaBuzz platform API.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200)
    }),
    response: object({
      status: catalogStatus,
      message: string2().nullable(),
      drama: object({
        id: string2(),
        provider: string2(),
        title: string2(),
        cover: string2().nullable(),
        synopsis: string2().nullable(),
        genre: string2().nullable(),
        language: string2().nullable(),
        rating: number2().nullable(),
        episodes: number2().nullable(),
        year: number2().nullable(),
        status: string2().nullable()
      }).nullable()
    }),
    async handler(ctx, args) {
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error", message: r.error, drama: null };
      }
      if (r.family === "idrama") {
        const rec = await resolveIdramaRecord(ctx, r, args.dramaId, "meta");
        const base = rec ? anyItemToDrama(rec, r.info.slug) : null;
        if (!rec || !base) {
          return {
            status: "api_error",
            message: `Detail drama tidak ditemukan di ${r.info.name}. Buka judul ini dari Beranda, Jelajahi, atau Pencarian iDrama supaya datanya termuat.`,
            drama: null
          };
        }
        return {
          status: "ok",
          message: null,
          drama: {
            ...base,
            synopsis: firstString(rec, [
              "introduction",
              "desc",
              "synopsis",
              "summary",
              "description"
            ]),
            year: null,
            status: null
          }
        };
      }
      const id = encodeURIComponent(args.dramaId);
      let result;
      if (r.family === "shortmax") {
        result = await buzzFetch(ctx, r.base, `/api/v1/detail/${id}?lang=id`, "code");
      } else if (r.family === "goodshort") {
        result = await buzzFetch(ctx, r.base, `/book/${id}?lang=in`, "code");
      } else if (r.family === "netshort") {
        result = await buzzFetch(ctx, r.base, `/api/drama/${id}?lang=in`, "both");
      } else if (r.family === "dramawave") {
        result = await buzzFetch(ctx, r.base, `/api/drama/${id}?lang=in`, "both");
      } else if (r.family === "reelshort") {
        result = await buzzFetch(ctx, r.base, `/detail/${id}?lang=in`, "both");
      } else if (r.family === "flextv") {
        result = await buzzFetch(ctx, r.base, `/api/drama/detail?series_id=${id}`, "both");
      } else if (r.family === "pinedrama") {
        result = await buzzFetch(ctx, r.base, `/detail?id=${id}&lang=id`, "code");
      } else if (BESPOKE_FAMILIES.has(r.family)) {
        const detailPaths = {
          melolo: { path: `/api/detail/${id}?lang=id`, auth: "code" },
          starshort: { path: `/api/starshort/show/${id}?locale=id`, auth: "code" },
          freereels: { path: `/api/freereels/drama/${id}?lang=id`, auth: "both" },
          fundrama: { path: `/api/fundrama/drama/${id}`, auth: "code" },
          microdrama: { path: `/api/microdrama/drama/${id}?lang=id`, auth: "code" },
          dotdrama: { path: `/api/drama/${id}?lang=id`, auth: "both" },
          dramabite: { path: `/drama/${id}?lang=id`, auth: "both" },
          cubetv: { path: `/api/detail/${id}?lang=id`, auth: "both" },
          flareflow: { path: `/api/detail?lang=id&id=${id}`, auth: "code" },
          serialplus: { path: `/api/detail?id=${id}&lang=id`, auth: "code" },
          reelife: { path: `/api/v1/book/${id}?lang=id`, auth: "both" },
          topdrama: { path: `/dramas/${id}?lang=id`, auth: "xtoken" },
          zebrashort: { path: `/dramas/${id}`, auth: "xtoken" },
          velolo: { path: `/drama/${id}?lang=id`, auth: "both" },
          vigloo: { path: `/api/drama/${id}?lang=id`, auth: "xtoken" },
          flickreels: { path: `/batchload/${id}?lang=en`, auth: "both" },
          reelbuzz: { path: `/api/drama/detail?id=${id}`, auth: "code" },
          happyshort: { path: `/api/hs/detail?id=${id}&lang=id`, auth: "both" },
          stardusttv: { path: `/video/summary-info?vid=${id}&lang=id_ID`, auth: "both" },
          storyreel: { path: `/api/v1/detail/${id}?lang=id`, auth: "both" },
          raptdrama: { path: `/api/raptdrama/detail?id=${id}`, auth: "both" }
        };
        const spec = detailPaths[r.family];
        if (spec) {
          result = await buzzFetch(ctx, mediaBase(r), spec.path, spec.auth);
        } else if (r.family === "rapidtv" || r.family === "shortswave" || r.family === "moboreels") {
          const listPath = r.family === "rapidtv" ? `/api/drama/list?lang=id&page=1&limit=50` : r.family === "shortswave" ? `/api/all?page=1&size=50&lang=id` : `/api/v1/series?lang=id`;
          const auth = r.family === "shortswave" || r.family === "moboreels" ? "code" : "both";
          let found = null;
          for (let page = 1;page <= 4 && !found; page++) {
            const path = page === 1 ? listPath : listPath.replace("page=1", `page=${page}`);
            const list = await buzzFetch(ctx, r.base, path, auth);
            if (!list.ok) {
              if (page === 1) {
                return {
                  status: list.kind,
                  message: list.message,
                  drama: null
                };
              }
              break;
            }
            const items = deepItems(list.data);
            if (items.length === 0)
              break;
            for (const item of items) {
              const mapped = anyItemToDrama(item, r.info.slug);
              if (mapped && mapped.id === args.dramaId) {
                found = asRecord(item);
                break;
              }
            }
          }
          if (!found) {
            return {
              status: "api_error",
              message: `Detail drama tidak ditemukan di ${r.info.name}.`,
              drama: null
            };
          }
          const base = anyItemToDrama(found, r.info.slug);
          if (!base) {
            return {
              status: "api_error",
              message: `Detail drama tidak ditemukan di ${r.info.name}.`,
              drama: null
            };
          }
          let episodes = base.episodes;
          if (r.family === "moboreels") {
            const det = await buzzFetch(ctx, r.base, `/api/v1/series/${id}`, "code");
            if (det.ok) {
              const drec = asRecord(det.data);
              const inner = drec ? asRecord(drec.data) : null;
              episodes = (inner ? toNumber(inner.totalEpisodes) : null) ?? episodes;
            }
          }
          return {
            status: "ok",
            message: null,
            drama: {
              ...base,
              episodes,
              synopsis: firstString(found, [
                "introduction",
                "desc",
                "synopsis",
                "summary",
                "description",
                "introduce",
                "dentra",
                "dwill",
                "dtas"
              ]),
              year: null,
              status: null
            }
          };
        } else {
          result = await uniformFetch(ctx, r, "detail", {
            bookId: args.dramaId
          });
        }
      } else {
        result = await uniformFetch(ctx, r, "detail", { bookId: args.dramaId });
      }
      if (!result.ok) {
        return { status: result.kind, message: result.message, drama: null };
      }
      const node = Array.isArray(result.data) ? result.data[0] : result.data;
      const rec = findBookRecord(node);
      if (!rec) {
        return {
          status: "api_error",
          message: `Detail drama tidak ditemukan di ${r.info.name}.`,
          drama: null
        };
      }
      const withId = rec.bookId == null && rec.id == null && rec.playlet_id == null && rec.shortPlayId == null ? { ...rec, bookId: args.dramaId } : rec;
      const base = anyItemToDrama(withId, r.info.slug);
      if (!base) {
        return {
          status: "api_error",
          message: `Detail drama tidak ditemukan di ${r.info.name}.`,
          drama: null
        };
      }
      return {
        status: "ok",
        message: null,
        drama: {
          ...base,
          synopsis: firstString(rec, [
            "introduction",
            "desc",
            "synopsis",
            "summary",
            "description",
            "introduce",
            "intro",
            "dentra",
            "dwill",
            "dtas"
          ]),
          year: null,
          status: null
        }
      };
    }
  }),
  getEpisodes: defineAction({
    description: "Lists the episodes of one drama from its DramaBuzz platform API.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200),
      page: number2().int().min(1).max(100).default(1),
      memberToken: string2().min(1).max(200).optional()
    }),
    response: object({
      status: catalogStatus,
      message: string2().nullable(),
      episodes: array(object({
        number: number2(),
        title: string2().nullable(),
        thumbnail: string2().nullable(),
        duration: string2().nullable(),
        locked: boolean2()
      })),
      totalEpisodes: number2().nullable(),
      freePreviewEpisodes: number2(),
      subscribed: boolean2(),
      note: string2().nullable(),
      providerLockedFrom: number2().nullable(),
      providerLockMessage: string2().nullable(),
      alternateProvider: alternateProvider.nullable()
    }),
    async handler(ctx, args) {
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      const base = {
        totalEpisodes: null,
        freePreviewEpisodes: FREE_PREVIEW_EPISODES,
        subscribed,
        note: null,
        providerLockedFrom: null,
        providerLockMessage: null,
        alternateProvider: null
      };
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error", message: r.error, episodes: [], ...base };
      }
      const id = encodeURIComponent(args.dramaId);
      let result;
      if (r.family === "shortmax") {
        result = await buzzFetch(ctx, r.base, `/api/v1/alleps/${id}?lang=id`, "code");
      } else if (r.family === "goodshort") {
        result = await buzzFetch(ctx, r.base, `/chapters/${id}?lang=in`, "code");
      } else if (r.family === "netshort" || r.family === "dramawave") {
        result = await buzzFetch(ctx, r.base, `/api/drama/${id}?lang=in`, "both");
      } else if (r.family === "reelshort") {
        result = await buzzFetch(ctx, r.base, `/allepisodes/${id}?lang=in`, "both");
      } else if (r.family === "flextv") {
        result = await buzzFetch(ctx, r.base, `/api/allepisodes?id=${id}`, "both");
      } else if (r.family === "pinedrama") {
        result = await buzzFetch(ctx, r.base, `/detail?id=${id}&lang=id`, "code");
      } else if (r.family === "idrama") {
        const rec = await resolveIdramaRecord(ctx, r, args.dramaId, "meta");
        const mapped = rec ? anyItemToDrama(rec, r.info.slug) : null;
        const count = mapped?.episodes ?? null;
        if (!rec || !mapped || count == null || count <= 0) {
          return {
            status: "api_error",
            message: `Daftar episode tidak ditemukan di ${r.info.name}.`,
            episodes: [],
            ...base
          };
        }
        const rpe = asRecord(rec.read_progress_episode);
        const ep1Seconds = rpe ? toNumber(rpe.duration) : null;
        const episodes = Array.from({ length: count }, (_, i) => ({
          number: i + 1,
          title: null,
          thumbnail: i === 0 && rpe ? firstString(rpe, ["episode_cover"]) : null,
          duration: i === 0 && ep1Seconds != null && ep1Seconds > 0 ? `${Math.floor(ep1Seconds / 60)}:${String(Math.floor(ep1Seconds % 60)).padStart(2, "0")}` : null,
          locked: i >= 1
        }));
        const alternate = await findAlternateByTitle(ctx, mapped.title, r.info.slug, `alternate:idrama:${args.dramaId}`);
        return {
          status: "ok",
          message: null,
          episodes,
          totalEpisodes: count,
          freePreviewEpisodes: FREE_PREVIEW_EPISODES,
          subscribed,
          note: null,
          providerLockedFrom: 2,
          providerLockMessage: IDRAMA_LOCK_MESSAGE,
          alternateProvider: alternate
        };
      } else if (BESPOKE_FAMILIES.has(r.family)) {
        const episodePaths = {
          melolo: { path: `/api/detail/${id}?lang=id`, auth: "code" },
          starshort: {
            path: `/api/starshort/show/${id}/episodes?locale=id`,
            auth: "code"
          },
          freereels: { path: `/api/freereels/drama/${id}?lang=id`, auth: "both" },
          fundrama: {
            path: `/api/fundrama/drama/${id}/episodes?lang=id`,
            auth: "code"
          },
          dramabite: { path: `/episodes/${id}?lang=id`, auth: "both" },
          cubetv: { path: `/api/episodes/${id}?lang=id`, auth: "both" },
          flareflow: { path: `/api/episodes?lang=id&id=${id}`, auth: "code" },
          serialplus: { path: `/api/episodes?id=${id}&lang=id`, auth: "code" },
          shortswave: {
            path: `/api/drama/${id}/episodes?lang=id`,
            auth: "code"
          },
          reelife: {
            path: `/api/v1/book/${id}/chapters?lang=id`,
            auth: "both"
          },
          topdrama: { path: `/dramas/${id}/all-episodes?lang=id`, auth: "xtoken" },
          zebrashort: { path: `/dramas/${id}/episodes`, auth: "xtoken" },
          velolo: { path: `/drama/${id}?lang=id`, auth: "both" },
          vigloo: { path: `/api/drama/${id}?lang=id`, auth: "xtoken" },
          flickreels: { path: `/batchload/${id}?lang=en`, auth: "both" },
          reelbuzz: { path: `/api/drama/detail?id=${id}`, auth: "code" },
          happyshort: { path: `/api/hs/episodes?id=${id}&lang=id`, auth: "both" },
          stardusttv: {
            path: `/video/episodes?vid=${id}&lang=id_ID`,
            auth: "both"
          },
          storyreel: { path: `/api/v1/alleps/${id}?lang=id`, auth: "both" },
          moboreels: { path: `/api/v1/series/${id}`, auth: "code" },
          raptdrama: { path: `/api/raptdrama/episodes?id=${id}`, auth: "both" }
        };
        const spec = episodePaths[r.family];
        if (spec) {
          result = await buzzFetch(ctx, mediaBase(r), spec.path, spec.auth);
        } else if (r.family === "rapidtv") {
          const record = await findRapidTvListRecord(ctx, r, args.dramaId);
          const video = record ? extractRapidTvTitleVideo(record) : null;
          if (!record || !video) {
            return {
              status: "api_error",
              message: `Daftar episode tidak ditemukan di ${r.info.name}.`,
              episodes: [],
              ...base
            };
          }
          const mapped = anyItemToDrama(record, r.info.slug);
          const secs = video.durationSeconds;
          let alternate = null;
          try {
            const alt = await resolveAdapter(ctx, "fundrama");
            if (!("error" in alt)) {
              const epsRes = await buzzFetch(ctx, mediaBase(alt), `/api/fundrama/drama/${id}/episodes?lang=id`, "code", { timeoutMs: 12000, maxRetries: 0 });
              if (epsRes.ok) {
                const count = parseEpisodes(epsRes.data).length;
                if (count > 1) {
                  alternate = {
                    provider: "fundrama",
                    name: alt.info.name,
                    dramaId: args.dramaId,
                    title: mapped?.title ?? args.dramaId,
                    cover: mapped?.cover ?? null,
                    episodes: count
                  };
                }
              }
            }
          } catch {
            alternate = null;
          }
          return {
            status: "ok",
            message: null,
            episodes: [
              {
                number: 1,
                title: "Episode 1",
                thumbnail: mapped?.cover ?? null,
                duration: secs != null && secs > 0 ? `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}` : null,
                locked: false
              }
            ],
            totalEpisodes: 1,
            freePreviewEpisodes: FREE_PREVIEW_EPISODES,
            subscribed,
            providerLockedFrom: null,
            providerLockMessage: null,
            alternateProvider: alternate,
            note: alternate ? `Di RapidTV, judul ini hanya bisa ditonton Episode 1-nya saja. Mau lanjut sampai tamat? Tonton judul yang sama di ${alternate.name} \u2014 di sana episodenya lengkap (${alternate.episodes} episode).` : "Di RapidTV, judul ini hanya bisa ditonton Episode 1-nya saja."
          };
        } else {
          let count = null;
          if (r.family === "microdrama") {
            const det = await buzzFetch(ctx, r.base, `/api/microdrama/drama/${id}?lang=id`, "code");
            if (!det.ok) {
              return {
                status: det.kind,
                message: det.message,
                episodes: [],
                ...base
              };
            }
            const rec = findBookRecord(det.data);
            count = rec ? toNumber(rec.total_episodes) ?? toNumber(rec.totalEpisodes) ?? toNumber(rec.episodes) : null;
          } else if (r.family === "dotdrama") {
            const det = await buzzFetch(ctx, r.base, `/api/drama/${id}?lang=id`, "both");
            if (!det.ok) {
              return {
                status: det.kind,
                message: det.message,
                episodes: [],
                ...base
              };
            }
            const rec = findBookRecord(det.data);
            count = rec ? toNumber(rec.ewood) ?? toNumber(rec.total_episodes) ?? toNumber(rec.episodes) : null;
          }
          if (count == null || count <= 0) {
            return {
              status: "api_error",
              message: `Daftar episode tidak ditemukan di ${r.info.name}.`,
              episodes: [],
              ...base
            };
          }
          return {
            status: "ok",
            message: null,
            episodes: Array.from({ length: count }, (_, i) => ({
              number: i + 1,
              title: null,
              thumbnail: null,
              duration: null,
              locked: false
            })),
            totalEpisodes: count,
            freePreviewEpisodes: FREE_PREVIEW_EPISODES,
            subscribed,
            note: null,
            providerLockedFrom: null,
            providerLockMessage: null,
            alternateProvider: null
          };
        }
      } else {
        result = await uniformFetch(ctx, r, "allepisode", {
          bookId: args.dramaId
        });
      }
      if (!result.ok) {
        return {
          status: result.kind,
          message: result.message,
          episodes: [],
          ...base
        };
      }
      if (r.family === "pinedrama") {
        let episodes = parseEpisodes(result.data).map((e) => ({
          number: e.number,
          title: e.title,
          thumbnail: e.thumbnail,
          duration: e.duration,
          locked: e.locked && e.number > FREE_PREVIEW_EPISODES
        }));
        if (episodes.length === 0) {
          let node = result.data;
          for (let i = 0;i < 3; i++) {
            const rec = asRecord(node);
            if (!rec)
              break;
            if (rec.data != null && typeof rec.data === "object") {
              node = rec.data;
              continue;
            }
            break;
          }
          const rec = asRecord(node);
          const total = rec ? toNumber(rec.total_episodes) ?? toNumber(rec.totalEpisodes) ?? toNumber(rec.episodes) : null;
          if (total != null && total > 0) {
            episodes = Array.from({ length: total }, (_, i) => ({
              number: i + 1,
              title: null,
              thumbnail: null,
              duration: null,
              locked: false
            }));
          }
        }
        return {
          status: "ok",
          message: null,
          episodes,
          totalEpisodes: episodes.length || null,
          freePreviewEpisodes: FREE_PREVIEW_EPISODES,
          subscribed,
          note: null,
          providerLockedFrom: null,
          providerLockMessage: null,
          alternateProvider: null
        };
      }
      let episodes = parseEpisodes(result.data).map((e) => ({
        number: e.number,
        title: e.title,
        thumbnail: e.thumbnail,
        duration: e.duration,
        locked: e.locked && e.number > FREE_PREVIEW_EPISODES
      }));
      if (episodes.length === 0) {
        const rec = findBookRecord(result.data);
        const mapped = rec ? anyItemToDrama(rec, r.info.slug) : null;
        const total = mapped?.episodes ?? (rec ? toNumber(rec.total_episodes) ?? toNumber(rec.totalEpisodes) ?? toNumber(rec.episode_count) ?? toNumber(rec.episodes) : null);
        if (total != null && total > 0 && total <= 1e4) {
          episodes = Array.from({ length: total }, (_, i) => ({
            number: i + 1,
            title: null,
            thumbnail: null,
            duration: null,
            locked: false
          }));
        }
      }
      return {
        status: "ok",
        message: null,
        episodes,
        totalEpisodes: episodes.length || null,
        freePreviewEpisodes: FREE_PREVIEW_EPISODES,
        subscribed,
        note: null,
        providerLockedFrom: null,
        providerLockMessage: null,
        alternateProvider: null
      };
    }
  }),
  getPlayUrl: defineAction({
    description: "Resolves the playable stream for one episode server-side, plus the subtitle languages and audio languages the provider offers for it and a downloadable file when one exists. Also opens a media session: the player fetches every stream byte through this server (proxyMediaSegment / prepareMediaFile / prepareNativePlaylist), never from the provider host directly. Episodes past the free preview require an active Rp35.000/month subscription.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200),
      episode: number2().int().min(1).max(1e4),
      supportsHevc: boolean2().optional(),
      memberToken: string2().min(1).max(200).optional(),
      fullMovie: boolean2().optional()
    }),
    response: object({
      status: _enum(["ok", "not_connected", "api_error", "locked"]),
      message: string2().nullable(),
      streamUrl: string2().nullable(),
      streamKind: _enum(["hls", "file"]),
      qualities: array(string2()),
      subtitles: array(object({ lang: string2(), label: string2() })),
      audioLanguages: array(object({ code: string2(), name: string2() })),
      downloadUrl: string2().nullable(),
      downloadKind: _enum(["mp4", "hls"]).nullable(),
      mediaSession: string2().nullable()
    }),
    async handler(ctx, args) {
      const empty = {
        streamUrl: null,
        streamKind: "file",
        qualities: [],
        subtitles: [],
        audioLanguages: [],
        downloadUrl: null,
        downloadKind: null,
        mediaSession: null
      };
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      if (!subscribed && (args.fullMovie === true || args.episode > FREE_PREVIEW_EPISODES)) {
        return {
          status: "locked",
          message: args.fullMovie === true ? "Film Utuh (tanpa episode, dari awal sampai tamat) khusus member aktif. Langganan Rp35.000/bulan untuk membuka mode ini." : "Episode ini khusus pelanggan. Langganan Rp35.000/bulan untuk nonton semua episode.",
          ...empty
        };
      }
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error", message: r.error, ...empty };
      }
      const result = await fetchEpisodeMedia(ctx, r, args.dramaId, args.episode, {
        supportsHevc: args.supportsHevc
      });
      if (!result.ok) {
        return { status: result.kind, message: result.message, ...empty };
      }
      const media = result.media;
      const [audioLanguages, detectedKind] = await Promise.all([
        fetchHlsAudioLanguages(media.streamUrl),
        detectStreamKind(media.streamUrl)
      ]);
      const streamKind = media.hlsPrepareKey ? "file" : detectedKind;
      return {
        status: "ok",
        message: null,
        streamUrl: media.streamUrl,
        streamKind,
        qualities: media.qualities,
        subtitles: media.subtitles.map((s) => ({ lang: s.lang, label: s.label })),
        audioLanguages,
        downloadUrl: media.downloadUrl,
        downloadKind: media.downloadKind,
        mediaSession: createMediaSession(media)
      };
    }
  }),
  getSubtitleTrack: defineAction({
    description: "Fetches one episode subtitle track in the requested language from the provider and returns it converted to WebVTT, ready for the player's subtitle track. Same subscription gate as playback.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200),
      episode: number2().int().min(1).max(1e4),
      lang: string2().min(1).max(40),
      memberToken: string2().min(1).max(200).optional(),
      fullMovie: boolean2().optional()
    }),
    response: object({
      status: _enum(["ok", "not_connected", "api_error", "locked"]),
      message: string2().nullable(),
      vtt: string2().nullable()
    }),
    async handler(ctx, args) {
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      if (!subscribed && (args.fullMovie === true || args.episode > FREE_PREVIEW_EPISODES)) {
        return {
          status: "locked",
          message: "Subtitle episode ini khusus pelanggan. Langganan Rp35.000/bulan untuk membuka semua episode.",
          vtt: null
        };
      }
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error", message: r.error, vtt: null };
      }
      const result = await fetchEpisodeMedia(ctx, r, args.dramaId, args.episode);
      if (!result.ok) {
        return { status: result.kind, message: result.message, vtt: null };
      }
      const track = result.media.subtitles.find((s) => s.lang === args.lang) ?? result.media.subtitles.find((s) => langPrimary(s.lang) === langPrimary(args.lang));
      if (!track) {
        return {
          status: "api_error",
          message: `Subtitle bahasa ${args.lang} tidak tersedia untuk episode ini.`,
          vtt: null
        };
      }
      let res;
      try {
        res = await fetch(track.url, {
          headers: { "User-Agent": BROWSER_UA, Accept: "text/vtt, text/plain, */*" },
          signal: AbortSignal.timeout(20000)
        });
      } catch {
        return {
          status: "api_error",
          message: "Tidak bisa mengambil file subtitle dari provider. Coba lagi.",
          vtt: null
        };
      }
      if (!res.ok) {
        return {
          status: "api_error",
          message: `Provider membalas HTTP ${res.status} saat mengambil subtitle.`,
          vtt: null
        };
      }
      const raw = await res.text();
      return { status: "ok", message: null, vtt: subtitleToVtt(raw) };
    }
  }),
  getDownloadInfo: defineAction({
    description: "Resolves the downloadable file for one episode server-side and opens a media session for it: prepareMediaFile (direct MP4) or prepareHlsDownload (HLS) then produce the actual file on this server, and the browser downloads it from here. Episodes past the free preview require an active Rp35.000/month subscription.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200),
      episode: number2().int().min(1).max(1e4),
      memberToken: string2().min(1).max(200).optional()
    }),
    response: object({
      status: _enum(["ok", "not_connected", "api_error", "locked"]),
      message: string2().nullable(),
      downloadUrl: string2().nullable(),
      downloadKind: _enum(["mp4", "hls"]).nullable(),
      streamUrl: string2().nullable(),
      mediaSession: string2().nullable()
    }),
    async handler(ctx, args) {
      const empty = {
        downloadUrl: null,
        downloadKind: null,
        streamUrl: null,
        mediaSession: null
      };
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      if (!subscribed && args.episode > FREE_PREVIEW_EPISODES) {
        return {
          status: "locked",
          message: "Download episode ini khusus pelanggan. Langganan Rp35.000/bulan untuk mengunduh semua episode.",
          ...empty
        };
      }
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error", message: r.error, ...empty };
      }
      const result = await fetchEpisodeMedia(ctx, r, args.dramaId, args.episode);
      if (!result.ok) {
        return { status: result.kind, message: result.message, ...empty };
      }
      return {
        status: "ok",
        message: null,
        downloadUrl: result.media.downloadUrl,
        downloadKind: result.media.downloadKind,
        streamUrl: result.media.streamUrl,
        mediaSession: createMediaSession(result.media)
      };
    }
  }),
  proxyMediaSegment: defineAction({
    description: "Proxies ONE media fetch (HLS playlist, segment, key, or rendition) for an active media session: the server fetches the provider URL itself and returns the bytes as base64, so the browser only ever talks to this server. Only the session's own stream/download URLs \u2014 and URLs its playlists reference \u2014 may be fetched.",
    request: object({
      session: string2().min(1).max(64),
      url: string2().min(1).max(3000)
    }),
    response: object({
      status: _enum(["ok", "api_error"]),
      message: string2().nullable(),
      contentType: string2().nullable(),
      dataBase64: string2().nullable()
    }),
    async handler(_ctx, args) {
      const failed = (message) => ({
        status: "api_error",
        message,
        contentType: null,
        dataBase64: null
      });
      const session = getMediaSession(args.session);
      if (!session) {
        return failed("Sesi putar sudah kedaluwarsa. Muat ulang episode ini lalu coba lagi.");
      }
      if (!session.allowed.has(args.url)) {
        return failed("URL media tidak dikenali untuk sesi ini.");
      }
      try {
        const fetched = await fetchMediaBytes(args.url, 20000, PROXY_MAX_BYTES);
        if (isPlaylistBytes(fetched)) {
          const text = new TextDecoder().decode(fetched.bytes);
          for (const child of playlistChildUrls(text, args.url)) {
            session.allowed.add(child);
          }
        }
        return {
          status: "ok",
          message: null,
          contentType: fetched.contentType || null,
          dataBase64: bytesToBase64(fetched.bytes)
        };
      } catch (e) {
        return failed(e instanceof Error ? `Server tidak bisa mengambil data dari provider. ${e.message}` : "Server tidak bisa mengambil data dari provider. Coba lagi.");
      }
    }
  }),
  prepareMediaFile: defineAction({
    description: "Copies the direct media file (MP4) of a media session's episode from the provider into this site's own storage, server-side, and returns its URL here. Files a phone browser cannot decode are prepared first: CENC-encrypted files are decrypted with the content key the provider supplied (Melolo), and HEVC video is transcoded to H.264. A session whose stream is an HLS playlist the viewer's browser cannot decode (iDrama HEVC) is prepared from the playlist instead: the host's ffmpeg ingests it (AES-128 segments included) and transcodes it to an H.264 file. Preparation advances in bounded slices (a full prepare can take 30\u201390 s, longer than one action request may live): each call does one slice and answers 'preparing' until the file is stored, when it answers 'ok' with the file URL on this server \u2014 never the provider host. The client polls this same action; slices resume across calls and across sessions for the same episode.",
    privileged: [
      Privileged.mediaJobStart,
      Privileged.mediaJobAppend,
      Privileged.mediaJobProcessStart,
      Privileged.mediaJobPlaylistStart,
      Privileged.mediaJobStatus,
      Privileged.mediaJobRead,
      Privileged.mediaJobFinish
    ],
    request: object({ session: string2().min(1).max(64) }),
    response: object({
      status: _enum(["ok", "preparing", "api_error"]),
      message: string2().nullable(),
      fileUrl: string2().nullable()
    }),
    async handler(ctx, args) {
      const session = getMediaSession(args.session);
      if (!session) {
        return {
          status: "api_error",
          message: "Sesi media sudah kedaluwarsa. Muat ulang episode ini lalu coba lagi.",
          fileUrl: null
        };
      }
      const outcome = session.hlsPrepareKey ? await advanceHlsTranscodePrepare(ctx, session) : await advanceFilePrepare(ctx, session.downloadUrl ?? session.streamUrl, session.contentKey);
      if (outcome.status === "ok") {
        return { status: "ok", message: null, fileUrl: outcome.fileUrl };
      }
      if (outcome.status === "preparing") {
        return { status: "preparing", message: null, fileUrl: null };
      }
      return {
        status: "api_error",
        message: `Server tidak bisa menyiapkan file video. ${outcome.message}`,
        fileUrl: null
      };
    }
  }),
  prepareHlsDownload: defineAction({
    description: "Assembles a media session's HLS episode into ONE downloadable file on the server (highest-bandwidth variant, all segments concatenated in playlist order) and returns its URL on this site, so the browser downloads a single file from here instead of fetching segments from the provider. Assembly advances in bounded slices \u2014 each call appends the next segments to a host-side job and answers 'preparing' until the file is stored, when it answers 'ok'; the client polls this same action and slices resume across calls and sessions for the same episode.",
    privileged: [
      Privileged.mediaJobStart,
      Privileged.mediaJobAppend,
      Privileged.mediaJobFinalizeCopy,
      Privileged.mediaJobRead,
      Privileged.mediaJobFinish
    ],
    request: object({ session: string2().min(1).max(64) }),
    response: object({
      status: _enum(["ok", "preparing", "api_error"]),
      message: string2().nullable(),
      fileUrl: string2().nullable()
    }),
    async handler(ctx, args) {
      const session = getMediaSession(args.session);
      if (!session) {
        return {
          status: "api_error",
          message: "Sesi unduhan sudah kedaluwarsa. Buka ulang episode ini lalu coba lagi.",
          fileUrl: null
        };
      }
      const outcome = await advanceHlsDownload(ctx, session);
      if (outcome.status === "ok") {
        return { status: "ok", message: null, fileUrl: outcome.fileUrl };
      }
      if (outcome.status === "preparing") {
        return { status: "preparing", message: null, fileUrl: null };
      }
      return {
        status: "api_error",
        message: `Server tidak bisa menyiapkan unduhan. ${outcome.message}`,
        fileUrl: null
      };
    }
  }),
  prepareNativePlaylist: defineAction({
    description: "Prepares an HLS stream for browsers without MSE (native HLS only): copies every segment into this site's own storage and returns a rewritten playlist URL on this server whose entries point at those copies, so native playback never contacts the provider host either. Works in bounded slices like prepareMediaFile (copied segments persist between calls): answers 'preparing' until the playlist is stored, then 'ok'.",
    request: object({ session: string2().min(1).max(64) }),
    response: object({
      status: _enum(["ok", "preparing", "api_error"]),
      message: string2().nullable(),
      fileUrl: string2().nullable()
    }),
    async handler(ctx, args) {
      const session = getMediaSession(args.session);
      if (!session) {
        return {
          status: "api_error",
          message: "Sesi putar sudah kedaluwarsa. Muat ulang episode ini lalu coba lagi.",
          fileUrl: null
        };
      }
      try {
        const fileUrl = await buildNativePlaylist(ctx, session);
        if (fileUrl === null) {
          return { status: "preparing", message: null, fileUrl: null };
        }
        return { status: "ok", message: null, fileUrl };
      } catch (e) {
        return {
          status: "api_error",
          message: e instanceof Error ? `Server tidak bisa menyiapkan stream. ${e.message}` : "Server tidak bisa menyiapkan stream. Coba lagi sebentar.",
          fileUrl: null
        };
      }
    }
  }),
  getSubscription: defineAction({
    description: "Returns the logged-in member's own subscription state (none, pending, active with days left, or expired). Without a valid member token it returns 'none' \u2014 another customer's order is never shown to a guest.",
    request: object({
      memberToken: string2().min(1).max(200).optional()
    }),
    response: subscriptionView,
    async handler(ctx, args) {
      if (args.memberToken) {
        const wa = await memberWhatsappForToken(ctx, args.memberToken);
        if (wa) {
          const row = await latestSubscriptionForWhatsapp(ctx, wa);
          return subscriptionRowView(row);
        }
      }
      return subscriptionRowView(undefined);
    }
  }),
  startSubscription: defineAction({
    description: "Creates a pending Rp35.000/1-month subscription order with the viewer's name, WhatsApp number and chosen payment method, awaiting admin approval after payment.",
    request: object({
      name: string2().trim().min(2).max(80),
      whatsapp: string2().trim().min(8).max(20),
      paymentMethod: string2().trim().min(1).max(40).optional()
    }),
    response: object({ ok: literal(true), id: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const existing = await latestSubscriptionForWhatsapp(ctx, normalizeWhatsapp(args.whatsapp));
      if (existing) {
        const existingState = subscriptionRowView(existing).state;
        if (existingState === "active") {
          return { ok: true, id: existing.id };
        }
        if (existingState === "pending") {
          if (args.paymentMethod && args.paymentMethod !== existing.paymentMethod) {
            await db.update(subscriptions).set({ paymentMethod: args.paymentMethod }).where(eq(subscriptions.id, existing.id));
            ctx.invalidateQueries();
          }
          return { ok: true, id: existing.id };
        }
      }
      const inserted = await db.insert(subscriptions).values({
        name: args.name,
        whatsapp: args.whatsapp,
        paymentMethod: args.paymentMethod ?? null,
        priceIdr: SUBSCRIPTION_PRICE_IDR,
        status: "pending"
      }).returning({ id: subscriptions.id });
      const row = inserted[0];
      if (!row)
        throw new Error("startSubscription: insert returned no rows");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    }
  }),
  confirmSubscriptionPaid: defineAction({
    description: "ADMIN ONLY: approves one pending subscription order (by id) after the admin verified the customer's WhatsApp payment confirmation, activating it for 30 days. Requires the admin token; customers cannot approve their own orders.",
    request: object({
      id: number2().int().min(1),
      adminToken: string2().min(1).max(200)
    }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db();
      const rows = await db.select().from(subscriptions).where(eq(subscriptions.id, args.id)).limit(1);
      const row = rows[0];
      if (!row) {
        throw new Error("Pesanan langganan tidak ditemukan.");
      }
      if (row.status !== "pending") {
        throw new Error("Pesanan ini sudah tidak menunggu persetujuan.");
      }
      const now = new Date;
      const expires = new Date(now.getTime() + SUBSCRIPTION_DAYS * 86400000);
      await db.update(subscriptions).set({ status: "active", startsAt: now, expiresAt: expires }).where(eq(subscriptions.id, row.id));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  deleteSubscriptionAdmin: defineAction({
    description: "ADMIN ONLY: permanently deletes one subscription order by id (rejecting a pending order or removing a duplicate/expired/active record; deleting an active order revokes that member's access). Requires the admin token; customers cannot delete orders.",
    request: object({
      id: number2().int().min(1),
      adminToken: string2().min(1).max(200)
    }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db();
      const rows = await db.select().from(subscriptions).where(eq(subscriptions.id, args.id)).limit(1);
      const row = rows[0];
      if (!row) {
        throw new Error("Pesanan langganan tidak ditemukan (mungkin sudah dihapus).");
      }
      await db.delete(subscriptions).where(eq(subscriptions.id, row.id));
      const normalized = normalizeWhatsapp(row.whatsapp);
      const remaining = await db.select().from(subscriptions);
      const stillHasOrder = remaining.some((r) => normalizeWhatsapp(r.whatsapp) === normalized);
      if (!stillHasOrder) {
        await db.delete(memberSessions).where(eq(memberSessions.whatsapp, normalized));
      }
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  getAdminAccess: defineAction({
    description: "Reports whether an admin token has been set yet, so the admin page can show the first-time setup form or the token entry form.",
    request: object({}),
    response: object({ tokenSet: boolean2() }),
    async handler(ctx) {
      return { tokenSet: await getAdminToken(ctx) != null };
    }
  }),
  setupAdminToken: defineAction({
    description: "Sets the admin token the first time only (stored server-side, never returned). Fails once a token exists.",
    request: object({ adminToken: string2().trim().min(8).max(200) }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      const existing = await getAdminToken(ctx);
      if (existing) {
        throw new Error("Token admin sudah diatur dan tidak bisa diganti dari halaman ini.");
      }
      const db = ctx.db();
      await db.insert(settings).values({ key: "admin_token", value: args.adminToken }).onConflictDoUpdate({
        target: settings.key,
        set: { value: args.adminToken }
      });
      return { ok: true };
    }
  }),
  listSubscriptionsAdmin: defineAction({
    description: "ADMIN ONLY: lists every subscription order for the approval page \u2014 pending orders first (newest first), then active, then expired. Requires the admin token.",
    request: object({ adminToken: string2().min(1).max(200) }),
    response: object({
      subscriptions: array(object({
        id: number2(),
        name: string2(),
        whatsapp: string2(),
        paymentMethod: string2().nullable(),
        priceIdr: number2(),
        state: _enum(["pending", "active", "expired"]),
        createdAt: string2(),
        startsAt: string2().nullable(),
        expiresAt: string2().nullable()
      }))
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db();
      const rows = await db.select().from(subscriptions).orderBy(desc(subscriptions.id));
      const rank = { pending: 0, active: 1, expired: 2 };
      const items = rows.map((row) => {
        const view = subscriptionRowView(row);
        return {
          id: row.id,
          name: row.name,
          whatsapp: row.whatsapp,
          paymentMethod: row.paymentMethod ?? null,
          priceIdr: row.priceIdr,
          state: view.state === "none" ? "pending" : view.state,
          createdAt: row.createdAt.toISOString(),
          startsAt: view.startsAt,
          expiresAt: view.expiresAt
        };
      }).sort((a, b) => rank[a.state] - rank[b.state] || b.id - a.id);
      return { subscriptions: items };
    }
  }),
  loginMember: defineAction({
    description: "Member login with the WhatsApp number used at subscription time (name, when given, must match the subscription record). Issues a session token; the returned status is that number's own subscription state \u2014 'none' when no subscription exists for the number.",
    request: object({
      whatsapp: string2().trim().min(8).max(20),
      name: string2().trim().max(80).optional()
    }),
    response: object({
      status: _enum(["none", "pending", "active", "expired"]),
      token: string2().nullable(),
      name: string2().nullable(),
      whatsapp: string2().nullable(),
      expiresAt: string2().nullable(),
      daysLeft: number2().nullable()
    }),
    async handler(ctx, args) {
      const none = {
        status: "none",
        token: null,
        name: null,
        whatsapp: null,
        expiresAt: null,
        daysLeft: null
      };
      const normalized = normalizeWhatsapp(args.whatsapp);
      if (normalized.length < 9)
        return none;
      const row = await latestSubscriptionForWhatsapp(ctx, normalized);
      if (!row)
        return none;
      if (args.name && args.name.trim().toLowerCase() !== row.name.trim().toLowerCase()) {
        return none;
      }
      const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
      const db = ctx.db();
      await db.insert(memberSessions).values({
        token,
        whatsapp: normalized,
        name: row.name,
        createdAt: Date.now()
      });
      const view = subscriptionRowView(row);
      return {
        status: view.state === "none" ? "pending" : view.state,
        token,
        name: row.name,
        whatsapp: normalized,
        expiresAt: view.expiresAt,
        daysLeft: view.daysLeft
      };
    }
  }),
  getMemberSession: defineAction({
    description: "Resolves a member session token to the member and their current subscription status (re-checked live, so an admin approval takes effect without logging in again).",
    request: object({ token: string2().min(1).max(200) }),
    response: object({
      loggedIn: boolean2(),
      status: _enum(["none", "pending", "active", "expired"]),
      name: string2().nullable(),
      whatsapp: string2().nullable(),
      expiresAt: string2().nullable(),
      daysLeft: number2().nullable()
    }),
    async handler(ctx, args) {
      const wa = await memberWhatsappForToken(ctx, args.token);
      if (!wa) {
        return {
          loggedIn: false,
          status: "none",
          name: null,
          whatsapp: null,
          expiresAt: null,
          daysLeft: null
        };
      }
      const db = ctx.db();
      const sessions = await db.select().from(memberSessions).where(eq(memberSessions.token, args.token)).limit(1);
      const row = await latestSubscriptionForWhatsapp(ctx, wa);
      const view = subscriptionRowView(row);
      return {
        loggedIn: true,
        status: view.state,
        name: sessions[0]?.name ?? view.name,
        whatsapp: wa,
        expiresAt: view.expiresAt,
        daysLeft: view.daysLeft
      };
    }
  }),
  logoutMember: defineAction({
    description: "Ends a member session (deletes its token server-side).",
    request: object({ token: string2().min(1).max(200) }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      const db = ctx.db();
      await db.delete(memberSessions).where(eq(memberSessions.token, args.token));
      return { ok: true };
    }
  }),
  toggleFavorite: defineAction({
    description: "Adds a drama to favorites, or removes it if already saved.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200),
      title: string2().min(1).max(300),
      cover: string2().max(1000).nullable(),
      rating: number2().nullable(),
      episodes: number2().nullable()
    }),
    response: object({ favorited: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const existing = await db.select().from(favorites).where(and(eq(favorites.provider, args.provider), eq(favorites.dramaId, args.dramaId))).limit(1);
      if (existing[0]) {
        await db.delete(favorites).where(eq(favorites.id, existing[0].id));
        ctx.invalidateQueries();
        return { favorited: false };
      }
      await db.insert(favorites).values({
        provider: args.provider,
        dramaId: args.dramaId,
        title: args.title,
        cover: args.cover,
        rating: args.rating,
        episodes: args.episodes
      });
      ctx.invalidateQueries();
      return { favorited: true };
    }
  }),
  listFavorites: defineAction({
    description: "Lists saved favorite dramas, newest first.",
    request: object({}),
    response: object({
      favorites: array(object({
        provider: string2(),
        dramaId: string2(),
        title: string2(),
        cover: string2().nullable(),
        rating: number2().nullable(),
        episodes: number2().nullable()
      }))
    }),
    async handler(ctx) {
      const db = ctx.db();
      const rows = await db.select().from(favorites).orderBy(desc(favorites.id));
      return {
        favorites: rows.map((r) => ({
          provider: r.provider,
          dramaId: r.dramaId,
          title: r.title,
          cover: r.cover,
          rating: r.rating,
          episodes: r.episodes
        }))
      };
    }
  }),
  isFavorite: defineAction({
    description: "Checks whether one drama is in the favorites list.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200)
    }),
    response: object({ favorited: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(favorites).where(and(eq(favorites.provider, args.provider), eq(favorites.dramaId, args.dramaId))).limit(1);
      return { favorited: rows.length > 0 };
    }
  }),
  recordHistory: defineAction({
    description: "Records that the viewer started watching an episode, for the continue-watching row.",
    request: object({
      provider: string2().min(1).max(40),
      dramaId: string2().min(1).max(200),
      title: string2().min(1).max(300),
      cover: string2().max(1000).nullable(),
      episode: number2().int().min(1).max(1e4)
    }),
    response: object({ ok: literal(true) }),
    async handler(ctx, args) {
      const db = ctx.db();
      await db.insert(history).values({
        provider: args.provider,
        dramaId: args.dramaId,
        title: args.title,
        cover: args.cover,
        episode: args.episode,
        updatedAt: new Date
      }).onConflictDoUpdate({
        target: [history.provider, history.dramaId],
        set: {
          title: args.title,
          cover: args.cover,
          episode: args.episode,
          updatedAt: new Date
        }
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  listHistory: defineAction({
    description: "Lists recently watched dramas with the last episode reached.",
    request: object({ limit: number2().int().min(1).max(50).default(20) }),
    response: object({
      history: array(object({
        provider: string2(),
        dramaId: string2(),
        title: string2(),
        cover: string2().nullable(),
        episode: number2(),
        updatedAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(history).orderBy(desc(history.updatedAt)).limit(args.limit);
      return {
        history: rows.map((r) => ({
          provider: r.provider,
          dramaId: r.dramaId,
          title: r.title,
          cover: r.cover,
          episode: r.episode,
          updatedAt: r.updatedAt.toISOString()
        }))
      };
    }
  })
};
export {
  Actions
};
