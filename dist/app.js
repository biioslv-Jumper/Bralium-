(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../../../opt/npm-tools/node_modules/scheduler/cjs/scheduler.production.js
  var require_scheduler_production = __commonJS({
    "../../../opt/npm-tools/node_modules/scheduler/cjs/scheduler.production.js"(exports) {
      "use strict";
      function push(heap, node) {
        var index = heap.length;
        heap.push(node);
        a: for (; 0 < index; ) {
          var parentIndex = index - 1 >>> 1, parent = heap[parentIndex];
          if (0 < compare(parent, node))
            heap[parentIndex] = node, heap[index] = parent, index = parentIndex;
          else break a;
        }
      }
      function peek(heap) {
        return 0 === heap.length ? null : heap[0];
      }
      function pop(heap) {
        if (0 === heap.length) return null;
        var first = heap[0], last = heap.pop();
        if (last !== first) {
          heap[0] = last;
          a: for (var index = 0, length = heap.length, halfLength = length >>> 1; index < halfLength; ) {
            var leftIndex = 2 * (index + 1) - 1, left = heap[leftIndex], rightIndex = leftIndex + 1, right = heap[rightIndex];
            if (0 > compare(left, last))
              rightIndex < length && 0 > compare(right, left) ? (heap[index] = right, heap[rightIndex] = last, index = rightIndex) : (heap[index] = left, heap[leftIndex] = last, index = leftIndex);
            else if (rightIndex < length && 0 > compare(right, last))
              heap[index] = right, heap[rightIndex] = last, index = rightIndex;
            else break a;
          }
        }
        return first;
      }
      function compare(a, b) {
        var diff = a.sortIndex - b.sortIndex;
        return 0 !== diff ? diff : a.id - b.id;
      }
      exports.unstable_now = void 0;
      if ("object" === typeof performance && "function" === typeof performance.now) {
        localPerformance = performance;
        exports.unstable_now = function() {
          return localPerformance.now();
        };
      } else {
        localDate = Date, initialTime = localDate.now();
        exports.unstable_now = function() {
          return localDate.now() - initialTime;
        };
      }
      var localPerformance;
      var localDate;
      var initialTime;
      var taskQueue = [];
      var timerQueue = [];
      var taskIdCounter = 1;
      var currentTask = null;
      var currentPriorityLevel = 3;
      var isPerformingWork = false;
      var isHostCallbackScheduled = false;
      var isHostTimeoutScheduled = false;
      var needsPaint = false;
      var localSetTimeout = "function" === typeof setTimeout ? setTimeout : null;
      var localClearTimeout = "function" === typeof clearTimeout ? clearTimeout : null;
      var localSetImmediate = "undefined" !== typeof setImmediate ? setImmediate : null;
      function advanceTimers(currentTime) {
        for (var timer = peek(timerQueue); null !== timer; ) {
          if (null === timer.callback) pop(timerQueue);
          else if (timer.startTime <= currentTime)
            pop(timerQueue), timer.sortIndex = timer.expirationTime, push(taskQueue, timer);
          else break;
          timer = peek(timerQueue);
        }
      }
      function handleTimeout(currentTime) {
        isHostTimeoutScheduled = false;
        advanceTimers(currentTime);
        if (!isHostCallbackScheduled)
          if (null !== peek(taskQueue))
            isHostCallbackScheduled = true, isMessageLoopRunning || (isMessageLoopRunning = true, schedulePerformWorkUntilDeadline());
          else {
            var firstTimer = peek(timerQueue);
            null !== firstTimer && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
          }
      }
      var isMessageLoopRunning = false;
      var taskTimeoutID = -1;
      var frameInterval = 5;
      var startTime = -1;
      function shouldYieldToHost() {
        return needsPaint ? true : exports.unstable_now() - startTime < frameInterval ? false : true;
      }
      function performWorkUntilDeadline() {
        needsPaint = false;
        if (isMessageLoopRunning) {
          var currentTime = exports.unstable_now();
          startTime = currentTime;
          var hasMoreWork = true;
          try {
            a: {
              isHostCallbackScheduled = false;
              isHostTimeoutScheduled && (isHostTimeoutScheduled = false, localClearTimeout(taskTimeoutID), taskTimeoutID = -1);
              isPerformingWork = true;
              var previousPriorityLevel = currentPriorityLevel;
              try {
                b: {
                  advanceTimers(currentTime);
                  for (currentTask = peek(taskQueue); null !== currentTask && !(currentTask.expirationTime > currentTime && shouldYieldToHost()); ) {
                    var callback = currentTask.callback;
                    if ("function" === typeof callback) {
                      currentTask.callback = null;
                      currentPriorityLevel = currentTask.priorityLevel;
                      var continuationCallback = callback(
                        currentTask.expirationTime <= currentTime
                      );
                      currentTime = exports.unstable_now();
                      if ("function" === typeof continuationCallback) {
                        currentTask.callback = continuationCallback;
                        advanceTimers(currentTime);
                        hasMoreWork = true;
                        break b;
                      }
                      currentTask === peek(taskQueue) && pop(taskQueue);
                      advanceTimers(currentTime);
                    } else pop(taskQueue);
                    currentTask = peek(taskQueue);
                  }
                  if (null !== currentTask) hasMoreWork = true;
                  else {
                    var firstTimer = peek(timerQueue);
                    null !== firstTimer && requestHostTimeout(
                      handleTimeout,
                      firstTimer.startTime - currentTime
                    );
                    hasMoreWork = false;
                  }
                }
                break a;
              } finally {
                currentTask = null, currentPriorityLevel = previousPriorityLevel, isPerformingWork = false;
              }
              hasMoreWork = void 0;
            }
          } finally {
            hasMoreWork ? schedulePerformWorkUntilDeadline() : isMessageLoopRunning = false;
          }
        }
      }
      var schedulePerformWorkUntilDeadline;
      if ("function" === typeof localSetImmediate)
        schedulePerformWorkUntilDeadline = function() {
          localSetImmediate(performWorkUntilDeadline);
        };
      else if ("undefined" !== typeof MessageChannel) {
        channel = new MessageChannel(), port = channel.port2;
        channel.port1.onmessage = performWorkUntilDeadline;
        schedulePerformWorkUntilDeadline = function() {
          port.postMessage(null);
        };
      } else
        schedulePerformWorkUntilDeadline = function() {
          localSetTimeout(performWorkUntilDeadline, 0);
        };
      var channel;
      var port;
      function requestHostTimeout(callback, ms) {
        taskTimeoutID = localSetTimeout(function() {
          callback(exports.unstable_now());
        }, ms);
      }
      exports.unstable_IdlePriority = 5;
      exports.unstable_ImmediatePriority = 1;
      exports.unstable_LowPriority = 4;
      exports.unstable_NormalPriority = 3;
      exports.unstable_Profiling = null;
      exports.unstable_UserBlockingPriority = 2;
      exports.unstable_cancelCallback = function(task) {
        task.callback = null;
      };
      exports.unstable_forceFrameRate = function(fps) {
        0 > fps || 125 < fps ? console.error(
          "forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"
        ) : frameInterval = 0 < fps ? Math.floor(1e3 / fps) : 5;
      };
      exports.unstable_getCurrentPriorityLevel = function() {
        return currentPriorityLevel;
      };
      exports.unstable_next = function(eventHandler) {
        switch (currentPriorityLevel) {
          case 1:
          case 2:
          case 3:
            var priorityLevel = 3;
            break;
          default:
            priorityLevel = currentPriorityLevel;
        }
        var previousPriorityLevel = currentPriorityLevel;
        currentPriorityLevel = priorityLevel;
        try {
          return eventHandler();
        } finally {
          currentPriorityLevel = previousPriorityLevel;
        }
      };
      exports.unstable_requestPaint = function() {
        needsPaint = true;
      };
      exports.unstable_runWithPriority = function(priorityLevel, eventHandler) {
        switch (priorityLevel) {
          case 1:
          case 2:
          case 3:
          case 4:
          case 5:
            break;
          default:
            priorityLevel = 3;
        }
        var previousPriorityLevel = currentPriorityLevel;
        currentPriorityLevel = priorityLevel;
        try {
          return eventHandler();
        } finally {
          currentPriorityLevel = previousPriorityLevel;
        }
      };
      exports.unstable_scheduleCallback = function(priorityLevel, callback, options) {
        var currentTime = exports.unstable_now();
        "object" === typeof options && null !== options ? (options = options.delay, options = "number" === typeof options && 0 < options ? currentTime + options : currentTime) : options = currentTime;
        switch (priorityLevel) {
          case 1:
            var timeout = -1;
            break;
          case 2:
            timeout = 250;
            break;
          case 5:
            timeout = 1073741823;
            break;
          case 4:
            timeout = 1e4;
            break;
          default:
            timeout = 5e3;
        }
        timeout = options + timeout;
        priorityLevel = {
          id: taskIdCounter++,
          callback,
          priorityLevel,
          startTime: options,
          expirationTime: timeout,
          sortIndex: -1
        };
        options > currentTime ? (priorityLevel.sortIndex = options, push(timerQueue, priorityLevel), null === peek(taskQueue) && priorityLevel === peek(timerQueue) && (isHostTimeoutScheduled ? (localClearTimeout(taskTimeoutID), taskTimeoutID = -1) : isHostTimeoutScheduled = true, requestHostTimeout(handleTimeout, options - currentTime))) : (priorityLevel.sortIndex = timeout, push(taskQueue, priorityLevel), isHostCallbackScheduled || isPerformingWork || (isHostCallbackScheduled = true, isMessageLoopRunning || (isMessageLoopRunning = true, schedulePerformWorkUntilDeadline())));
        return priorityLevel;
      };
      exports.unstable_shouldYield = shouldYieldToHost;
      exports.unstable_wrapCallback = function(callback) {
        var parentPriorityLevel = currentPriorityLevel;
        return function() {
          var previousPriorityLevel = currentPriorityLevel;
          currentPriorityLevel = parentPriorityLevel;
          try {
            return callback.apply(this, arguments);
          } finally {
            currentPriorityLevel = previousPriorityLevel;
          }
        };
      };
    }
  });

  // ../../../opt/npm-tools/node_modules/scheduler/index.js
  var require_scheduler = __commonJS({
    "../../../opt/npm-tools/node_modules/scheduler/index.js"(exports, module) {
      "use strict";
      if (true) {
        module.exports = require_scheduler_production();
      } else {
        module.exports = null;
      }
    }
  });

  // ../../../opt/npm-tools/node_modules/react/cjs/react.production.js
  var require_react_production = __commonJS({
    "../../../opt/npm-tools/node_modules/react/cjs/react.production.js"(exports) {
      "use strict";
      var REACT_ELEMENT_TYPE = /* @__PURE__ */ Symbol.for("react.transitional.element");
      var REACT_PORTAL_TYPE = /* @__PURE__ */ Symbol.for("react.portal");
      var REACT_FRAGMENT_TYPE = /* @__PURE__ */ Symbol.for("react.fragment");
      var REACT_STRICT_MODE_TYPE = /* @__PURE__ */ Symbol.for("react.strict_mode");
      var REACT_PROFILER_TYPE = /* @__PURE__ */ Symbol.for("react.profiler");
      var REACT_CONSUMER_TYPE = /* @__PURE__ */ Symbol.for("react.consumer");
      var REACT_CONTEXT_TYPE = /* @__PURE__ */ Symbol.for("react.context");
      var REACT_FORWARD_REF_TYPE = /* @__PURE__ */ Symbol.for("react.forward_ref");
      var REACT_SUSPENSE_TYPE = /* @__PURE__ */ Symbol.for("react.suspense");
      var REACT_MEMO_TYPE = /* @__PURE__ */ Symbol.for("react.memo");
      var REACT_LAZY_TYPE = /* @__PURE__ */ Symbol.for("react.lazy");
      var REACT_ACTIVITY_TYPE = /* @__PURE__ */ Symbol.for("react.activity");
      var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
      function getIteratorFn(maybeIterable) {
        if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
        maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
        return "function" === typeof maybeIterable ? maybeIterable : null;
      }
      var ReactNoopUpdateQueue = {
        isMounted: function() {
          return false;
        },
        enqueueForceUpdate: function() {
        },
        enqueueReplaceState: function() {
        },
        enqueueSetState: function() {
        }
      };
      var assign = Object.assign;
      var emptyObject = {};
      function Component(props, context, updater) {
        this.props = props;
        this.context = context;
        this.refs = emptyObject;
        this.updater = updater || ReactNoopUpdateQueue;
      }
      Component.prototype.isReactComponent = {};
      Component.prototype.setState = function(partialState, callback) {
        if ("object" !== typeof partialState && "function" !== typeof partialState && null != partialState)
          throw Error(
            "takes an object of state variables to update or a function which returns an object of state variables."
          );
        this.updater.enqueueSetState(this, partialState, callback, "setState");
      };
      Component.prototype.forceUpdate = function(callback) {
        this.updater.enqueueForceUpdate(this, callback, "forceUpdate");
      };
      function ComponentDummy() {
      }
      ComponentDummy.prototype = Component.prototype;
      function PureComponent(props, context, updater) {
        this.props = props;
        this.context = context;
        this.refs = emptyObject;
        this.updater = updater || ReactNoopUpdateQueue;
      }
      var pureComponentPrototype = PureComponent.prototype = new ComponentDummy();
      pureComponentPrototype.constructor = PureComponent;
      assign(pureComponentPrototype, Component.prototype);
      pureComponentPrototype.isPureReactComponent = true;
      var isArrayImpl = Array.isArray;
      function noop() {
      }
      var ReactSharedInternals = { H: null, A: null, T: null, S: null };
      var hasOwnProperty = Object.prototype.hasOwnProperty;
      function ReactElement(type, key, props) {
        var refProp = props.ref;
        return {
          $$typeof: REACT_ELEMENT_TYPE,
          type,
          key,
          ref: void 0 !== refProp ? refProp : null,
          props
        };
      }
      function cloneAndReplaceKey(oldElement, newKey) {
        return ReactElement(oldElement.type, newKey, oldElement.props);
      }
      function isValidElement(object) {
        return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
      }
      function escape(key) {
        var escaperLookup = { "=": "=0", ":": "=2" };
        return "$" + key.replace(/[=:]/g, function(match) {
          return escaperLookup[match];
        });
      }
      var userProvidedKeyEscapeRegex = /\/+/g;
      function getElementKey(element, index) {
        return "object" === typeof element && null !== element && null != element.key ? escape("" + element.key) : index.toString(36);
      }
      function resolveThenable(thenable) {
        switch (thenable.status) {
          case "fulfilled":
            return thenable.value;
          case "rejected":
            throw thenable.reason;
          default:
            switch ("string" === typeof thenable.status ? thenable.then(noop, noop) : (thenable.status = "pending", thenable.then(
              function(fulfilledValue) {
                "pending" === thenable.status && (thenable.status = "fulfilled", thenable.value = fulfilledValue);
              },
              function(error) {
                "pending" === thenable.status && (thenable.status = "rejected", thenable.reason = error);
              }
            )), thenable.status) {
              case "fulfilled":
                return thenable.value;
              case "rejected":
                throw thenable.reason;
            }
        }
        throw thenable;
      }
      function mapIntoArray(children, array, escapedPrefix, nameSoFar, callback) {
        var type = typeof children;
        if ("undefined" === type || "boolean" === type) children = null;
        var invokeCallback = false;
        if (null === children) invokeCallback = true;
        else
          switch (type) {
            case "bigint":
            case "string":
            case "number":
              invokeCallback = true;
              break;
            case "object":
              switch (children.$$typeof) {
                case REACT_ELEMENT_TYPE:
                case REACT_PORTAL_TYPE:
                  invokeCallback = true;
                  break;
                case REACT_LAZY_TYPE:
                  return invokeCallback = children._init, mapIntoArray(
                    invokeCallback(children._payload),
                    array,
                    escapedPrefix,
                    nameSoFar,
                    callback
                  );
              }
          }
        if (invokeCallback)
          return callback = callback(children), invokeCallback = "" === nameSoFar ? "." + getElementKey(children, 0) : nameSoFar, isArrayImpl(callback) ? (escapedPrefix = "", null != invokeCallback && (escapedPrefix = invokeCallback.replace(userProvidedKeyEscapeRegex, "$&/") + "/"), mapIntoArray(callback, array, escapedPrefix, "", function(c) {
            return c;
          })) : null != callback && (isValidElement(callback) && (callback = cloneAndReplaceKey(
            callback,
            escapedPrefix + (null == callback.key || children && children.key === callback.key ? "" : ("" + callback.key).replace(
              userProvidedKeyEscapeRegex,
              "$&/"
            ) + "/") + invokeCallback
          )), array.push(callback)), 1;
        invokeCallback = 0;
        var nextNamePrefix = "" === nameSoFar ? "." : nameSoFar + ":";
        if (isArrayImpl(children))
          for (var i = 0; i < children.length; i++)
            nameSoFar = children[i], type = nextNamePrefix + getElementKey(nameSoFar, i), invokeCallback += mapIntoArray(
              nameSoFar,
              array,
              escapedPrefix,
              type,
              callback
            );
        else if (i = getIteratorFn(children), "function" === typeof i)
          for (children = i.call(children), i = 0; !(nameSoFar = children.next()).done; )
            nameSoFar = nameSoFar.value, type = nextNamePrefix + getElementKey(nameSoFar, i++), invokeCallback += mapIntoArray(
              nameSoFar,
              array,
              escapedPrefix,
              type,
              callback
            );
        else if ("object" === type) {
          if ("function" === typeof children.then)
            return mapIntoArray(
              resolveThenable(children),
              array,
              escapedPrefix,
              nameSoFar,
              callback
            );
          array = String(children);
          throw Error(
            "Objects are not valid as a React child (found: " + ("[object Object]" === array ? "object with keys {" + Object.keys(children).join(", ") + "}" : array) + "). If you meant to render a collection of children, use an array instead."
          );
        }
        return invokeCallback;
      }
      function mapChildren(children, func, context) {
        if (null == children) return children;
        var result = [], count = 0;
        mapIntoArray(children, result, "", "", function(child) {
          return func.call(context, child, count++);
        });
        return result;
      }
      function lazyInitializer(payload) {
        if (-1 === payload._status) {
          var ctor = payload._result;
          ctor = ctor();
          ctor.then(
            function(moduleObject) {
              if (0 === payload._status || -1 === payload._status)
                payload._status = 1, payload._result = moduleObject;
            },
            function(error) {
              if (0 === payload._status || -1 === payload._status)
                payload._status = 2, payload._result = error;
            }
          );
          -1 === payload._status && (payload._status = 0, payload._result = ctor);
        }
        if (1 === payload._status) return payload._result.default;
        throw payload._result;
      }
      var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
        if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
          var event = new window.ErrorEvent("error", {
            bubbles: true,
            cancelable: true,
            message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
            error
          });
          if (!window.dispatchEvent(event)) return;
        } else if ("object" === typeof process && "function" === typeof process.emit) {
          process.emit("uncaughtException", error);
          return;
        }
        console.error(error);
      };
      var Children = {
        map: mapChildren,
        forEach: function(children, forEachFunc, forEachContext) {
          mapChildren(
            children,
            function() {
              forEachFunc.apply(this, arguments);
            },
            forEachContext
          );
        },
        count: function(children) {
          var n = 0;
          mapChildren(children, function() {
            n++;
          });
          return n;
        },
        toArray: function(children) {
          return mapChildren(children, function(child) {
            return child;
          }) || [];
        },
        only: function(children) {
          if (!isValidElement(children))
            throw Error(
              "React.Children.only expected to receive a single React element child."
            );
          return children;
        }
      };
      exports.Activity = REACT_ACTIVITY_TYPE;
      exports.Children = Children;
      exports.Component = Component;
      exports.Fragment = REACT_FRAGMENT_TYPE;
      exports.Profiler = REACT_PROFILER_TYPE;
      exports.PureComponent = PureComponent;
      exports.StrictMode = REACT_STRICT_MODE_TYPE;
      exports.Suspense = REACT_SUSPENSE_TYPE;
      exports.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ReactSharedInternals;
      exports.__COMPILER_RUNTIME = {
        __proto__: null,
        c: function(size) {
          return ReactSharedInternals.H.useMemoCache(size);
        }
      };
      exports.cache = function(fn) {
        return function() {
          return fn.apply(null, arguments);
        };
      };
      exports.cacheSignal = function() {
        return null;
      };
      exports.cloneElement = function(element, config, children) {
        if (null === element || void 0 === element)
          throw Error(
            "The argument must be a React element, but you passed " + element + "."
          );
        var props = assign({}, element.props), key = element.key;
        if (null != config)
          for (propName in void 0 !== config.key && (key = "" + config.key), config)
            !hasOwnProperty.call(config, propName) || "key" === propName || "__self" === propName || "__source" === propName || "ref" === propName && void 0 === config.ref || (props[propName] = config[propName]);
        var propName = arguments.length - 2;
        if (1 === propName) props.children = children;
        else if (1 < propName) {
          for (var childArray = Array(propName), i = 0; i < propName; i++)
            childArray[i] = arguments[i + 2];
          props.children = childArray;
        }
        return ReactElement(element.type, key, props);
      };
      exports.createContext = function(defaultValue) {
        defaultValue = {
          $$typeof: REACT_CONTEXT_TYPE,
          _currentValue: defaultValue,
          _currentValue2: defaultValue,
          _threadCount: 0,
          Provider: null,
          Consumer: null
        };
        defaultValue.Provider = defaultValue;
        defaultValue.Consumer = {
          $$typeof: REACT_CONSUMER_TYPE,
          _context: defaultValue
        };
        return defaultValue;
      };
      exports.createElement = function(type, config, children) {
        var propName, props = {}, key = null;
        if (null != config)
          for (propName in void 0 !== config.key && (key = "" + config.key), config)
            hasOwnProperty.call(config, propName) && "key" !== propName && "__self" !== propName && "__source" !== propName && (props[propName] = config[propName]);
        var childrenLength = arguments.length - 2;
        if (1 === childrenLength) props.children = children;
        else if (1 < childrenLength) {
          for (var childArray = Array(childrenLength), i = 0; i < childrenLength; i++)
            childArray[i] = arguments[i + 2];
          props.children = childArray;
        }
        if (type && type.defaultProps)
          for (propName in childrenLength = type.defaultProps, childrenLength)
            void 0 === props[propName] && (props[propName] = childrenLength[propName]);
        return ReactElement(type, key, props);
      };
      exports.createRef = function() {
        return { current: null };
      };
      exports.forwardRef = function(render) {
        return { $$typeof: REACT_FORWARD_REF_TYPE, render };
      };
      exports.isValidElement = isValidElement;
      exports.lazy = function(ctor) {
        return {
          $$typeof: REACT_LAZY_TYPE,
          _payload: { _status: -1, _result: ctor },
          _init: lazyInitializer
        };
      };
      exports.memo = function(type, compare) {
        return {
          $$typeof: REACT_MEMO_TYPE,
          type,
          compare: void 0 === compare ? null : compare
        };
      };
      exports.startTransition = function(scope) {
        var prevTransition = ReactSharedInternals.T, currentTransition = {};
        ReactSharedInternals.T = currentTransition;
        try {
          var returnValue = scope(), onStartTransitionFinish = ReactSharedInternals.S;
          null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
          "object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && returnValue.then(noop, reportGlobalError);
        } catch (error) {
          reportGlobalError(error);
        } finally {
          null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
        }
      };
      exports.unstable_useCacheRefresh = function() {
        return ReactSharedInternals.H.useCacheRefresh();
      };
      exports.use = function(usable) {
        return ReactSharedInternals.H.use(usable);
      };
      exports.useActionState = function(action, initialState, permalink) {
        return ReactSharedInternals.H.useActionState(action, initialState, permalink);
      };
      exports.useCallback = function(callback, deps) {
        return ReactSharedInternals.H.useCallback(callback, deps);
      };
      exports.useContext = function(Context) {
        return ReactSharedInternals.H.useContext(Context);
      };
      exports.useDebugValue = function() {
      };
      exports.useDeferredValue = function(value, initialValue) {
        return ReactSharedInternals.H.useDeferredValue(value, initialValue);
      };
      exports.useEffect = function(create, deps) {
        return ReactSharedInternals.H.useEffect(create, deps);
      };
      exports.useEffectEvent = function(callback) {
        return ReactSharedInternals.H.useEffectEvent(callback);
      };
      exports.useId = function() {
        return ReactSharedInternals.H.useId();
      };
      exports.useImperativeHandle = function(ref, create, deps) {
        return ReactSharedInternals.H.useImperativeHandle(ref, create, deps);
      };
      exports.useInsertionEffect = function(create, deps) {
        return ReactSharedInternals.H.useInsertionEffect(create, deps);
      };
      exports.useLayoutEffect = function(create, deps) {
        return ReactSharedInternals.H.useLayoutEffect(create, deps);
      };
      exports.useMemo = function(create, deps) {
        return ReactSharedInternals.H.useMemo(create, deps);
      };
      exports.useOptimistic = function(passthrough, reducer) {
        return ReactSharedInternals.H.useOptimistic(passthrough, reducer);
      };
      exports.useReducer = function(reducer, initialArg, init) {
        return ReactSharedInternals.H.useReducer(reducer, initialArg, init);
      };
      exports.useRef = function(initialValue) {
        return ReactSharedInternals.H.useRef(initialValue);
      };
      exports.useState = function(initialState) {
        return ReactSharedInternals.H.useState(initialState);
      };
      exports.useSyncExternalStore = function(subscribe2, getSnapshot, getServerSnapshot) {
        return ReactSharedInternals.H.useSyncExternalStore(
          subscribe2,
          getSnapshot,
          getServerSnapshot
        );
      };
      exports.useTransition = function() {
        return ReactSharedInternals.H.useTransition();
      };
      exports.version = "19.2.8";
    }
  });

  // ../../../opt/npm-tools/node_modules/react/index.js
  var require_react = __commonJS({
    "../../../opt/npm-tools/node_modules/react/index.js"(exports, module) {
      "use strict";
      if (true) {
        module.exports = require_react_production();
      } else {
        module.exports = null;
      }
    }
  });

  // ../../../opt/npm-tools/node_modules/react-dom/cjs/react-dom.production.js
  var require_react_dom_production = __commonJS({
    "../../../opt/npm-tools/node_modules/react-dom/cjs/react-dom.production.js"(exports) {
      "use strict";
      var React11 = require_react();
      function formatProdErrorMessage(code) {
        var url = "https://react.dev/errors/" + code;
        if (1 < arguments.length) {
          url += "?args[]=" + encodeURIComponent(arguments[1]);
          for (var i = 2; i < arguments.length; i++)
            url += "&args[]=" + encodeURIComponent(arguments[i]);
        }
        return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
      }
      function noop() {
      }
      var Internals = {
        d: {
          f: noop,
          r: function() {
            throw Error(formatProdErrorMessage(522));
          },
          D: noop,
          C: noop,
          L: noop,
          m: noop,
          X: noop,
          S: noop,
          M: noop
        },
        p: 0,
        findDOMNode: null
      };
      var REACT_PORTAL_TYPE = /* @__PURE__ */ Symbol.for("react.portal");
      function createPortal$1(children, containerInfo, implementation) {
        var key = 3 < arguments.length && void 0 !== arguments[3] ? arguments[3] : null;
        return {
          $$typeof: REACT_PORTAL_TYPE,
          key: null == key ? null : "" + key,
          children,
          containerInfo,
          implementation
        };
      }
      var ReactSharedInternals = React11.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
      function getCrossOriginStringAs(as, input) {
        if ("font" === as) return "";
        if ("string" === typeof input)
          return "use-credentials" === input ? input : "";
      }
      exports.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = Internals;
      exports.createPortal = function(children, container) {
        var key = 2 < arguments.length && void 0 !== arguments[2] ? arguments[2] : null;
        if (!container || 1 !== container.nodeType && 9 !== container.nodeType && 11 !== container.nodeType)
          throw Error(formatProdErrorMessage(299));
        return createPortal$1(children, container, null, key);
      };
      exports.flushSync = function(fn) {
        var previousTransition = ReactSharedInternals.T, previousUpdatePriority = Internals.p;
        try {
          if (ReactSharedInternals.T = null, Internals.p = 2, fn) return fn();
        } finally {
          ReactSharedInternals.T = previousTransition, Internals.p = previousUpdatePriority, Internals.d.f();
        }
      };
      exports.preconnect = function(href, options) {
        "string" === typeof href && (options ? (options = options.crossOrigin, options = "string" === typeof options ? "use-credentials" === options ? options : "" : void 0) : options = null, Internals.d.C(href, options));
      };
      exports.prefetchDNS = function(href) {
        "string" === typeof href && Internals.d.D(href);
      };
      exports.preinit = function(href, options) {
        if ("string" === typeof href && options && "string" === typeof options.as) {
          var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin), integrity = "string" === typeof options.integrity ? options.integrity : void 0, fetchPriority = "string" === typeof options.fetchPriority ? options.fetchPriority : void 0;
          "style" === as ? Internals.d.S(
            href,
            "string" === typeof options.precedence ? options.precedence : void 0,
            {
              crossOrigin,
              integrity,
              fetchPriority
            }
          ) : "script" === as && Internals.d.X(href, {
            crossOrigin,
            integrity,
            fetchPriority,
            nonce: "string" === typeof options.nonce ? options.nonce : void 0
          });
        }
      };
      exports.preinitModule = function(href, options) {
        if ("string" === typeof href)
          if ("object" === typeof options && null !== options) {
            if (null == options.as || "script" === options.as) {
              var crossOrigin = getCrossOriginStringAs(
                options.as,
                options.crossOrigin
              );
              Internals.d.M(href, {
                crossOrigin,
                integrity: "string" === typeof options.integrity ? options.integrity : void 0,
                nonce: "string" === typeof options.nonce ? options.nonce : void 0
              });
            }
          } else null == options && Internals.d.M(href);
      };
      exports.preload = function(href, options) {
        if ("string" === typeof href && "object" === typeof options && null !== options && "string" === typeof options.as) {
          var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin);
          Internals.d.L(href, as, {
            crossOrigin,
            integrity: "string" === typeof options.integrity ? options.integrity : void 0,
            nonce: "string" === typeof options.nonce ? options.nonce : void 0,
            type: "string" === typeof options.type ? options.type : void 0,
            fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0,
            referrerPolicy: "string" === typeof options.referrerPolicy ? options.referrerPolicy : void 0,
            imageSrcSet: "string" === typeof options.imageSrcSet ? options.imageSrcSet : void 0,
            imageSizes: "string" === typeof options.imageSizes ? options.imageSizes : void 0,
            media: "string" === typeof options.media ? options.media : void 0
          });
        }
      };
      exports.preloadModule = function(href, options) {
        if ("string" === typeof href)
          if (options) {
            var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
            Internals.d.m(href, {
              as: "string" === typeof options.as && "script" !== options.as ? options.as : void 0,
              crossOrigin,
              integrity: "string" === typeof options.integrity ? options.integrity : void 0
            });
          } else Internals.d.m(href);
      };
      exports.requestFormReset = function(form) {
        Internals.d.r(form);
      };
      exports.unstable_batchedUpdates = function(fn, a) {
        return fn(a);
      };
      exports.useFormState = function(action, initialState, permalink) {
        return ReactSharedInternals.H.useFormState(action, initialState, permalink);
      };
      exports.useFormStatus = function() {
        return ReactSharedInternals.H.useHostTransitionStatus();
      };
      exports.version = "19.2.8";
    }
  });

  // ../../../opt/npm-tools/node_modules/react-dom/index.js
  var require_react_dom = __commonJS({
    "../../../opt/npm-tools/node_modules/react-dom/index.js"(exports, module) {
      "use strict";
      function checkDCE() {
        if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") {
          return;
        }
        if (false) {
          throw new Error("^_^");
        }
        try {
          __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
        } catch (err) {
          console.error(err);
        }
      }
      if (true) {
        checkDCE();
        module.exports = require_react_dom_production();
      } else {
        module.exports = null;
      }
    }
  });

  // ../../../opt/npm-tools/node_modules/react-dom/cjs/react-dom-client.production.js
  var require_react_dom_client_production = __commonJS({
    "../../../opt/npm-tools/node_modules/react-dom/cjs/react-dom-client.production.js"(exports) {
      "use strict";
      var Scheduler = require_scheduler();
      var React11 = require_react();
      var ReactDOM = require_react_dom();
      function formatProdErrorMessage(code) {
        var url = "https://react.dev/errors/" + code;
        if (1 < arguments.length) {
          url += "?args[]=" + encodeURIComponent(arguments[1]);
          for (var i = 2; i < arguments.length; i++)
            url += "&args[]=" + encodeURIComponent(arguments[i]);
        }
        return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
      }
      function isValidContainer(node) {
        return !(!node || 1 !== node.nodeType && 9 !== node.nodeType && 11 !== node.nodeType);
      }
      function getNearestMountedFiber(fiber) {
        var node = fiber, nearestMounted = fiber;
        if (fiber.alternate) for (; node.return; ) node = node.return;
        else {
          fiber = node;
          do
            node = fiber, 0 !== (node.flags & 4098) && (nearestMounted = node.return), fiber = node.return;
          while (fiber);
        }
        return 3 === node.tag ? nearestMounted : null;
      }
      function getSuspenseInstanceFromFiber(fiber) {
        if (13 === fiber.tag) {
          var suspenseState = fiber.memoizedState;
          null === suspenseState && (fiber = fiber.alternate, null !== fiber && (suspenseState = fiber.memoizedState));
          if (null !== suspenseState) return suspenseState.dehydrated;
        }
        return null;
      }
      function getActivityInstanceFromFiber(fiber) {
        if (31 === fiber.tag) {
          var activityState = fiber.memoizedState;
          null === activityState && (fiber = fiber.alternate, null !== fiber && (activityState = fiber.memoizedState));
          if (null !== activityState) return activityState.dehydrated;
        }
        return null;
      }
      function assertIsMounted(fiber) {
        if (getNearestMountedFiber(fiber) !== fiber)
          throw Error(formatProdErrorMessage(188));
      }
      function findCurrentFiberUsingSlowPath(fiber) {
        var alternate = fiber.alternate;
        if (!alternate) {
          alternate = getNearestMountedFiber(fiber);
          if (null === alternate) throw Error(formatProdErrorMessage(188));
          return alternate !== fiber ? null : fiber;
        }
        for (var a = fiber, b = alternate; ; ) {
          var parentA = a.return;
          if (null === parentA) break;
          var parentB = parentA.alternate;
          if (null === parentB) {
            b = parentA.return;
            if (null !== b) {
              a = b;
              continue;
            }
            break;
          }
          if (parentA.child === parentB.child) {
            for (parentB = parentA.child; parentB; ) {
              if (parentB === a) return assertIsMounted(parentA), fiber;
              if (parentB === b) return assertIsMounted(parentA), alternate;
              parentB = parentB.sibling;
            }
            throw Error(formatProdErrorMessage(188));
          }
          if (a.return !== b.return) a = parentA, b = parentB;
          else {
            for (var didFindChild = false, child$0 = parentA.child; child$0; ) {
              if (child$0 === a) {
                didFindChild = true;
                a = parentA;
                b = parentB;
                break;
              }
              if (child$0 === b) {
                didFindChild = true;
                b = parentA;
                a = parentB;
                break;
              }
              child$0 = child$0.sibling;
            }
            if (!didFindChild) {
              for (child$0 = parentB.child; child$0; ) {
                if (child$0 === a) {
                  didFindChild = true;
                  a = parentB;
                  b = parentA;
                  break;
                }
                if (child$0 === b) {
                  didFindChild = true;
                  b = parentB;
                  a = parentA;
                  break;
                }
                child$0 = child$0.sibling;
              }
              if (!didFindChild) throw Error(formatProdErrorMessage(189));
            }
          }
          if (a.alternate !== b) throw Error(formatProdErrorMessage(190));
        }
        if (3 !== a.tag) throw Error(formatProdErrorMessage(188));
        return a.stateNode.current === a ? fiber : alternate;
      }
      function findCurrentHostFiberImpl(node) {
        var tag = node.tag;
        if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return node;
        for (node = node.child; null !== node; ) {
          tag = findCurrentHostFiberImpl(node);
          if (null !== tag) return tag;
          node = node.sibling;
        }
        return null;
      }
      var assign = Object.assign;
      var REACT_LEGACY_ELEMENT_TYPE = /* @__PURE__ */ Symbol.for("react.element");
      var REACT_ELEMENT_TYPE = /* @__PURE__ */ Symbol.for("react.transitional.element");
      var REACT_PORTAL_TYPE = /* @__PURE__ */ Symbol.for("react.portal");
      var REACT_FRAGMENT_TYPE = /* @__PURE__ */ Symbol.for("react.fragment");
      var REACT_STRICT_MODE_TYPE = /* @__PURE__ */ Symbol.for("react.strict_mode");
      var REACT_PROFILER_TYPE = /* @__PURE__ */ Symbol.for("react.profiler");
      var REACT_CONSUMER_TYPE = /* @__PURE__ */ Symbol.for("react.consumer");
      var REACT_CONTEXT_TYPE = /* @__PURE__ */ Symbol.for("react.context");
      var REACT_FORWARD_REF_TYPE = /* @__PURE__ */ Symbol.for("react.forward_ref");
      var REACT_SUSPENSE_TYPE = /* @__PURE__ */ Symbol.for("react.suspense");
      var REACT_SUSPENSE_LIST_TYPE = /* @__PURE__ */ Symbol.for("react.suspense_list");
      var REACT_MEMO_TYPE = /* @__PURE__ */ Symbol.for("react.memo");
      var REACT_LAZY_TYPE = /* @__PURE__ */ Symbol.for("react.lazy");
      var REACT_ACTIVITY_TYPE = /* @__PURE__ */ Symbol.for("react.activity");
      var REACT_MEMO_CACHE_SENTINEL = /* @__PURE__ */ Symbol.for("react.memo_cache_sentinel");
      var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
      function getIteratorFn(maybeIterable) {
        if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
        maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
        return "function" === typeof maybeIterable ? maybeIterable : null;
      }
      var REACT_CLIENT_REFERENCE = /* @__PURE__ */ Symbol.for("react.client.reference");
      function getComponentNameFromType(type) {
        if (null == type) return null;
        if ("function" === typeof type)
          return type.$$typeof === REACT_CLIENT_REFERENCE ? null : type.displayName || type.name || null;
        if ("string" === typeof type) return type;
        switch (type) {
          case REACT_FRAGMENT_TYPE:
            return "Fragment";
          case REACT_PROFILER_TYPE:
            return "Profiler";
          case REACT_STRICT_MODE_TYPE:
            return "StrictMode";
          case REACT_SUSPENSE_TYPE:
            return "Suspense";
          case REACT_SUSPENSE_LIST_TYPE:
            return "SuspenseList";
          case REACT_ACTIVITY_TYPE:
            return "Activity";
        }
        if ("object" === typeof type)
          switch (type.$$typeof) {
            case REACT_PORTAL_TYPE:
              return "Portal";
            case REACT_CONTEXT_TYPE:
              return type.displayName || "Context";
            case REACT_CONSUMER_TYPE:
              return (type._context.displayName || "Context") + ".Consumer";
            case REACT_FORWARD_REF_TYPE:
              var innerType = type.render;
              type = type.displayName;
              type || (type = innerType.displayName || innerType.name || "", type = "" !== type ? "ForwardRef(" + type + ")" : "ForwardRef");
              return type;
            case REACT_MEMO_TYPE:
              return innerType = type.displayName || null, null !== innerType ? innerType : getComponentNameFromType(type.type) || "Memo";
            case REACT_LAZY_TYPE:
              innerType = type._payload;
              type = type._init;
              try {
                return getComponentNameFromType(type(innerType));
              } catch (x) {
              }
          }
        return null;
      }
      var isArrayImpl = Array.isArray;
      var ReactSharedInternals = React11.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
      var ReactDOMSharedInternals = ReactDOM.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
      var sharedNotPendingObject = {
        pending: false,
        data: null,
        method: null,
        action: null
      };
      var valueStack = [];
      var index = -1;
      function createCursor(defaultValue) {
        return { current: defaultValue };
      }
      function pop(cursor) {
        0 > index || (cursor.current = valueStack[index], valueStack[index] = null, index--);
      }
      function push(cursor, value) {
        index++;
        valueStack[index] = cursor.current;
        cursor.current = value;
      }
      var contextStackCursor = createCursor(null);
      var contextFiberStackCursor = createCursor(null);
      var rootInstanceStackCursor = createCursor(null);
      var hostTransitionProviderCursor = createCursor(null);
      function pushHostContainer(fiber, nextRootInstance) {
        push(rootInstanceStackCursor, nextRootInstance);
        push(contextFiberStackCursor, fiber);
        push(contextStackCursor, null);
        switch (nextRootInstance.nodeType) {
          case 9:
          case 11:
            fiber = (fiber = nextRootInstance.documentElement) ? (fiber = fiber.namespaceURI) ? getOwnHostContext(fiber) : 0 : 0;
            break;
          default:
            if (fiber = nextRootInstance.tagName, nextRootInstance = nextRootInstance.namespaceURI)
              nextRootInstance = getOwnHostContext(nextRootInstance), fiber = getChildHostContextProd(nextRootInstance, fiber);
            else
              switch (fiber) {
                case "svg":
                  fiber = 1;
                  break;
                case "math":
                  fiber = 2;
                  break;
                default:
                  fiber = 0;
              }
        }
        pop(contextStackCursor);
        push(contextStackCursor, fiber);
      }
      function popHostContainer() {
        pop(contextStackCursor);
        pop(contextFiberStackCursor);
        pop(rootInstanceStackCursor);
      }
      function pushHostContext(fiber) {
        null !== fiber.memoizedState && push(hostTransitionProviderCursor, fiber);
        var context = contextStackCursor.current;
        var JSCompiler_inline_result = getChildHostContextProd(context, fiber.type);
        context !== JSCompiler_inline_result && (push(contextFiberStackCursor, fiber), push(contextStackCursor, JSCompiler_inline_result));
      }
      function popHostContext(fiber) {
        contextFiberStackCursor.current === fiber && (pop(contextStackCursor), pop(contextFiberStackCursor));
        hostTransitionProviderCursor.current === fiber && (pop(hostTransitionProviderCursor), HostTransitionContext._currentValue = sharedNotPendingObject);
      }
      var prefix;
      var suffix;
      function describeBuiltInComponentFrame(name) {
        if (void 0 === prefix)
          try {
            throw Error();
          } catch (x) {
            var match = x.stack.trim().match(/\n( *(at )?)/);
            prefix = match && match[1] || "";
            suffix = -1 < x.stack.indexOf("\n    at") ? " (<anonymous>)" : -1 < x.stack.indexOf("@") ? "@unknown:0:0" : "";
          }
        return "\n" + prefix + name + suffix;
      }
      var reentry = false;
      function describeNativeComponentFrame(fn, construct) {
        if (!fn || reentry) return "";
        reentry = true;
        var previousPrepareStackTrace = Error.prepareStackTrace;
        Error.prepareStackTrace = void 0;
        try {
          var RunInRootFrame = {
            DetermineComponentFrameRoot: function() {
              try {
                if (construct) {
                  var Fake = function() {
                    throw Error();
                  };
                  Object.defineProperty(Fake.prototype, "props", {
                    set: function() {
                      throw Error();
                    }
                  });
                  if ("object" === typeof Reflect && Reflect.construct) {
                    try {
                      Reflect.construct(Fake, []);
                    } catch (x) {
                      var control = x;
                    }
                    Reflect.construct(fn, [], Fake);
                  } else {
                    try {
                      Fake.call();
                    } catch (x$1) {
                      control = x$1;
                    }
                    fn.call(Fake.prototype);
                  }
                } else {
                  try {
                    throw Error();
                  } catch (x$2) {
                    control = x$2;
                  }
                  (Fake = fn()) && "function" === typeof Fake.catch && Fake.catch(function() {
                  });
                }
              } catch (sample) {
                if (sample && control && "string" === typeof sample.stack)
                  return [sample.stack, control.stack];
              }
              return [null, null];
            }
          };
          RunInRootFrame.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
          var namePropDescriptor = Object.getOwnPropertyDescriptor(
            RunInRootFrame.DetermineComponentFrameRoot,
            "name"
          );
          namePropDescriptor && namePropDescriptor.configurable && Object.defineProperty(
            RunInRootFrame.DetermineComponentFrameRoot,
            "name",
            { value: "DetermineComponentFrameRoot" }
          );
          var _RunInRootFrame$Deter = RunInRootFrame.DetermineComponentFrameRoot(), sampleStack = _RunInRootFrame$Deter[0], controlStack = _RunInRootFrame$Deter[1];
          if (sampleStack && controlStack) {
            var sampleLines = sampleStack.split("\n"), controlLines = controlStack.split("\n");
            for (namePropDescriptor = RunInRootFrame = 0; RunInRootFrame < sampleLines.length && !sampleLines[RunInRootFrame].includes("DetermineComponentFrameRoot"); )
              RunInRootFrame++;
            for (; namePropDescriptor < controlLines.length && !controlLines[namePropDescriptor].includes(
              "DetermineComponentFrameRoot"
            ); )
              namePropDescriptor++;
            if (RunInRootFrame === sampleLines.length || namePropDescriptor === controlLines.length)
              for (RunInRootFrame = sampleLines.length - 1, namePropDescriptor = controlLines.length - 1; 1 <= RunInRootFrame && 0 <= namePropDescriptor && sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]; )
                namePropDescriptor--;
            for (; 1 <= RunInRootFrame && 0 <= namePropDescriptor; RunInRootFrame--, namePropDescriptor--)
              if (sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
                if (1 !== RunInRootFrame || 1 !== namePropDescriptor) {
                  do
                    if (RunInRootFrame--, namePropDescriptor--, 0 > namePropDescriptor || sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
                      var frame = "\n" + sampleLines[RunInRootFrame].replace(" at new ", " at ");
                      fn.displayName && frame.includes("<anonymous>") && (frame = frame.replace("<anonymous>", fn.displayName));
                      return frame;
                    }
                  while (1 <= RunInRootFrame && 0 <= namePropDescriptor);
                }
                break;
              }
          }
        } finally {
          reentry = false, Error.prepareStackTrace = previousPrepareStackTrace;
        }
        return (previousPrepareStackTrace = fn ? fn.displayName || fn.name : "") ? describeBuiltInComponentFrame(previousPrepareStackTrace) : "";
      }
      function describeFiber(fiber, childFiber) {
        switch (fiber.tag) {
          case 26:
          case 27:
          case 5:
            return describeBuiltInComponentFrame(fiber.type);
          case 16:
            return describeBuiltInComponentFrame("Lazy");
          case 13:
            return fiber.child !== childFiber && null !== childFiber ? describeBuiltInComponentFrame("Suspense Fallback") : describeBuiltInComponentFrame("Suspense");
          case 19:
            return describeBuiltInComponentFrame("SuspenseList");
          case 0:
          case 15:
            return describeNativeComponentFrame(fiber.type, false);
          case 11:
            return describeNativeComponentFrame(fiber.type.render, false);
          case 1:
            return describeNativeComponentFrame(fiber.type, true);
          case 31:
            return describeBuiltInComponentFrame("Activity");
          default:
            return "";
        }
      }
      function getStackByFiberInDevAndProd(workInProgress2) {
        try {
          var info = "", previous = null;
          do
            info += describeFiber(workInProgress2, previous), previous = workInProgress2, workInProgress2 = workInProgress2.return;
          while (workInProgress2);
          return info;
        } catch (x) {
          return "\nError generating stack: " + x.message + "\n" + x.stack;
        }
      }
      var hasOwnProperty = Object.prototype.hasOwnProperty;
      var scheduleCallback$3 = Scheduler.unstable_scheduleCallback;
      var cancelCallback$1 = Scheduler.unstable_cancelCallback;
      var shouldYield = Scheduler.unstable_shouldYield;
      var requestPaint = Scheduler.unstable_requestPaint;
      var now = Scheduler.unstable_now;
      var getCurrentPriorityLevel = Scheduler.unstable_getCurrentPriorityLevel;
      var ImmediatePriority = Scheduler.unstable_ImmediatePriority;
      var UserBlockingPriority = Scheduler.unstable_UserBlockingPriority;
      var NormalPriority$1 = Scheduler.unstable_NormalPriority;
      var LowPriority = Scheduler.unstable_LowPriority;
      var IdlePriority = Scheduler.unstable_IdlePriority;
      var log$1 = Scheduler.log;
      var unstable_setDisableYieldValue = Scheduler.unstable_setDisableYieldValue;
      var rendererID = null;
      var injectedHook = null;
      function setIsStrictModeForDevtools(newIsStrictMode) {
        "function" === typeof log$1 && unstable_setDisableYieldValue(newIsStrictMode);
        if (injectedHook && "function" === typeof injectedHook.setStrictMode)
          try {
            injectedHook.setStrictMode(rendererID, newIsStrictMode);
          } catch (err) {
          }
      }
      var clz32 = Math.clz32 ? Math.clz32 : clz32Fallback;
      var log = Math.log;
      var LN2 = Math.LN2;
      function clz32Fallback(x) {
        x >>>= 0;
        return 0 === x ? 32 : 31 - (log(x) / LN2 | 0) | 0;
      }
      var nextTransitionUpdateLane = 256;
      var nextTransitionDeferredLane = 262144;
      var nextRetryLane = 4194304;
      function getHighestPriorityLanes(lanes) {
        var pendingSyncLanes = lanes & 42;
        if (0 !== pendingSyncLanes) return pendingSyncLanes;
        switch (lanes & -lanes) {
          case 1:
            return 1;
          case 2:
            return 2;
          case 4:
            return 4;
          case 8:
            return 8;
          case 16:
            return 16;
          case 32:
            return 32;
          case 64:
            return 64;
          case 128:
            return 128;
          case 256:
          case 512:
          case 1024:
          case 2048:
          case 4096:
          case 8192:
          case 16384:
          case 32768:
          case 65536:
          case 131072:
            return lanes & 261888;
          case 262144:
          case 524288:
          case 1048576:
          case 2097152:
            return lanes & 3932160;
          case 4194304:
          case 8388608:
          case 16777216:
          case 33554432:
            return lanes & 62914560;
          case 67108864:
            return 67108864;
          case 134217728:
            return 134217728;
          case 268435456:
            return 268435456;
          case 536870912:
            return 536870912;
          case 1073741824:
            return 0;
          default:
            return lanes;
        }
      }
      function getNextLanes(root2, wipLanes, rootHasPendingCommit) {
        var pendingLanes = root2.pendingLanes;
        if (0 === pendingLanes) return 0;
        var nextLanes = 0, suspendedLanes = root2.suspendedLanes, pingedLanes = root2.pingedLanes;
        root2 = root2.warmLanes;
        var nonIdlePendingLanes = pendingLanes & 134217727;
        0 !== nonIdlePendingLanes ? (pendingLanes = nonIdlePendingLanes & ~suspendedLanes, 0 !== pendingLanes ? nextLanes = getHighestPriorityLanes(pendingLanes) : (pingedLanes &= nonIdlePendingLanes, 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = nonIdlePendingLanes & ~root2, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))))) : (nonIdlePendingLanes = pendingLanes & ~suspendedLanes, 0 !== nonIdlePendingLanes ? nextLanes = getHighestPriorityLanes(nonIdlePendingLanes) : 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = pendingLanes & ~root2, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))));
        return 0 === nextLanes ? 0 : 0 !== wipLanes && wipLanes !== nextLanes && 0 === (wipLanes & suspendedLanes) && (suspendedLanes = nextLanes & -nextLanes, rootHasPendingCommit = wipLanes & -wipLanes, suspendedLanes >= rootHasPendingCommit || 32 === suspendedLanes && 0 !== (rootHasPendingCommit & 4194048)) ? wipLanes : nextLanes;
      }
      function checkIfRootIsPrerendering(root2, renderLanes2) {
        return 0 === (root2.pendingLanes & ~(root2.suspendedLanes & ~root2.pingedLanes) & renderLanes2);
      }
      function computeExpirationTime(lane, currentTime) {
        switch (lane) {
          case 1:
          case 2:
          case 4:
          case 8:
          case 64:
            return currentTime + 250;
          case 16:
          case 32:
          case 128:
          case 256:
          case 512:
          case 1024:
          case 2048:
          case 4096:
          case 8192:
          case 16384:
          case 32768:
          case 65536:
          case 131072:
          case 262144:
          case 524288:
          case 1048576:
          case 2097152:
            return currentTime + 5e3;
          case 4194304:
          case 8388608:
          case 16777216:
          case 33554432:
            return -1;
          case 67108864:
          case 134217728:
          case 268435456:
          case 536870912:
          case 1073741824:
            return -1;
          default:
            return -1;
        }
      }
      function claimNextRetryLane() {
        var lane = nextRetryLane;
        nextRetryLane <<= 1;
        0 === (nextRetryLane & 62914560) && (nextRetryLane = 4194304);
        return lane;
      }
      function createLaneMap(initial) {
        for (var laneMap = [], i = 0; 31 > i; i++) laneMap.push(initial);
        return laneMap;
      }
      function markRootUpdated$1(root2, updateLane) {
        root2.pendingLanes |= updateLane;
        268435456 !== updateLane && (root2.suspendedLanes = 0, root2.pingedLanes = 0, root2.warmLanes = 0);
      }
      function markRootFinished(root2, finishedLanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes) {
        var previouslyPendingLanes = root2.pendingLanes;
        root2.pendingLanes = remainingLanes;
        root2.suspendedLanes = 0;
        root2.pingedLanes = 0;
        root2.warmLanes = 0;
        root2.expiredLanes &= remainingLanes;
        root2.entangledLanes &= remainingLanes;
        root2.errorRecoveryDisabledLanes &= remainingLanes;
        root2.shellSuspendCounter = 0;
        var entanglements = root2.entanglements, expirationTimes = root2.expirationTimes, hiddenUpdates = root2.hiddenUpdates;
        for (remainingLanes = previouslyPendingLanes & ~remainingLanes; 0 < remainingLanes; ) {
          var index$7 = 31 - clz32(remainingLanes), lane = 1 << index$7;
          entanglements[index$7] = 0;
          expirationTimes[index$7] = -1;
          var hiddenUpdatesForLane = hiddenUpdates[index$7];
          if (null !== hiddenUpdatesForLane)
            for (hiddenUpdates[index$7] = null, index$7 = 0; index$7 < hiddenUpdatesForLane.length; index$7++) {
              var update = hiddenUpdatesForLane[index$7];
              null !== update && (update.lane &= -536870913);
            }
          remainingLanes &= ~lane;
        }
        0 !== spawnedLane && markSpawnedDeferredLane(root2, spawnedLane, 0);
        0 !== suspendedRetryLanes && 0 === updatedLanes && 0 !== root2.tag && (root2.suspendedLanes |= suspendedRetryLanes & ~(previouslyPendingLanes & ~finishedLanes));
      }
      function markSpawnedDeferredLane(root2, spawnedLane, entangledLanes) {
        root2.pendingLanes |= spawnedLane;
        root2.suspendedLanes &= ~spawnedLane;
        var spawnedLaneIndex = 31 - clz32(spawnedLane);
        root2.entangledLanes |= spawnedLane;
        root2.entanglements[spawnedLaneIndex] = root2.entanglements[spawnedLaneIndex] | 1073741824 | entangledLanes & 261930;
      }
      function markRootEntangled(root2, entangledLanes) {
        var rootEntangledLanes = root2.entangledLanes |= entangledLanes;
        for (root2 = root2.entanglements; rootEntangledLanes; ) {
          var index$8 = 31 - clz32(rootEntangledLanes), lane = 1 << index$8;
          lane & entangledLanes | root2[index$8] & entangledLanes && (root2[index$8] |= entangledLanes);
          rootEntangledLanes &= ~lane;
        }
      }
      function getBumpedLaneForHydration(root2, renderLanes2) {
        var renderLane = renderLanes2 & -renderLanes2;
        renderLane = 0 !== (renderLane & 42) ? 1 : getBumpedLaneForHydrationByLane(renderLane);
        return 0 !== (renderLane & (root2.suspendedLanes | renderLanes2)) ? 0 : renderLane;
      }
      function getBumpedLaneForHydrationByLane(lane) {
        switch (lane) {
          case 2:
            lane = 1;
            break;
          case 8:
            lane = 4;
            break;
          case 32:
            lane = 16;
            break;
          case 256:
          case 512:
          case 1024:
          case 2048:
          case 4096:
          case 8192:
          case 16384:
          case 32768:
          case 65536:
          case 131072:
          case 262144:
          case 524288:
          case 1048576:
          case 2097152:
          case 4194304:
          case 8388608:
          case 16777216:
          case 33554432:
            lane = 128;
            break;
          case 268435456:
            lane = 134217728;
            break;
          default:
            lane = 0;
        }
        return lane;
      }
      function lanesToEventPriority(lanes) {
        lanes &= -lanes;
        return 2 < lanes ? 8 < lanes ? 0 !== (lanes & 134217727) ? 32 : 268435456 : 8 : 2;
      }
      function resolveUpdatePriority() {
        var updatePriority = ReactDOMSharedInternals.p;
        if (0 !== updatePriority) return updatePriority;
        updatePriority = window.event;
        return void 0 === updatePriority ? 32 : getEventPriority(updatePriority.type);
      }
      function runWithPriority(priority, fn) {
        var previousPriority = ReactDOMSharedInternals.p;
        try {
          return ReactDOMSharedInternals.p = priority, fn();
        } finally {
          ReactDOMSharedInternals.p = previousPriority;
        }
      }
      var randomKey = Math.random().toString(36).slice(2);
      var internalInstanceKey = "__reactFiber$" + randomKey;
      var internalPropsKey = "__reactProps$" + randomKey;
      var internalContainerInstanceKey = "__reactContainer$" + randomKey;
      var internalEventHandlersKey = "__reactEvents$" + randomKey;
      var internalEventHandlerListenersKey = "__reactListeners$" + randomKey;
      var internalEventHandlesSetKey = "__reactHandles$" + randomKey;
      var internalRootNodeResourcesKey = "__reactResources$" + randomKey;
      var internalHoistableMarker = "__reactMarker$" + randomKey;
      function detachDeletedInstance(node) {
        delete node[internalInstanceKey];
        delete node[internalPropsKey];
        delete node[internalEventHandlersKey];
        delete node[internalEventHandlerListenersKey];
        delete node[internalEventHandlesSetKey];
      }
      function getClosestInstanceFromNode(targetNode) {
        var targetInst = targetNode[internalInstanceKey];
        if (targetInst) return targetInst;
        for (var parentNode = targetNode.parentNode; parentNode; ) {
          if (targetInst = parentNode[internalContainerInstanceKey] || parentNode[internalInstanceKey]) {
            parentNode = targetInst.alternate;
            if (null !== targetInst.child || null !== parentNode && null !== parentNode.child)
              for (targetNode = getParentHydrationBoundary(targetNode); null !== targetNode; ) {
                if (parentNode = targetNode[internalInstanceKey]) return parentNode;
                targetNode = getParentHydrationBoundary(targetNode);
              }
            return targetInst;
          }
          targetNode = parentNode;
          parentNode = targetNode.parentNode;
        }
        return null;
      }
      function getInstanceFromNode(node) {
        if (node = node[internalInstanceKey] || node[internalContainerInstanceKey]) {
          var tag = node.tag;
          if (5 === tag || 6 === tag || 13 === tag || 31 === tag || 26 === tag || 27 === tag || 3 === tag)
            return node;
        }
        return null;
      }
      function getNodeFromInstance(inst) {
        var tag = inst.tag;
        if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return inst.stateNode;
        throw Error(formatProdErrorMessage(33));
      }
      function getResourcesFromRoot(root2) {
        var resources = root2[internalRootNodeResourcesKey];
        resources || (resources = root2[internalRootNodeResourcesKey] = { hoistableStyles: /* @__PURE__ */ new Map(), hoistableScripts: /* @__PURE__ */ new Map() });
        return resources;
      }
      function markNodeAsHoistable(node) {
        node[internalHoistableMarker] = true;
      }
      var allNativeEvents = /* @__PURE__ */ new Set();
      var registrationNameDependencies = {};
      function registerTwoPhaseEvent(registrationName, dependencies) {
        registerDirectEvent(registrationName, dependencies);
        registerDirectEvent(registrationName + "Capture", dependencies);
      }
      function registerDirectEvent(registrationName, dependencies) {
        registrationNameDependencies[registrationName] = dependencies;
        for (registrationName = 0; registrationName < dependencies.length; registrationName++)
          allNativeEvents.add(dependencies[registrationName]);
      }
      var VALID_ATTRIBUTE_NAME_REGEX = RegExp(
        "^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"
      );
      var illegalAttributeNameCache = {};
      var validatedAttributeNameCache = {};
      function isAttributeNameSafe(attributeName) {
        if (hasOwnProperty.call(validatedAttributeNameCache, attributeName))
          return true;
        if (hasOwnProperty.call(illegalAttributeNameCache, attributeName)) return false;
        if (VALID_ATTRIBUTE_NAME_REGEX.test(attributeName))
          return validatedAttributeNameCache[attributeName] = true;
        illegalAttributeNameCache[attributeName] = true;
        return false;
      }
      function setValueForAttribute(node, name, value) {
        if (isAttributeNameSafe(name))
          if (null === value) node.removeAttribute(name);
          else {
            switch (typeof value) {
              case "undefined":
              case "function":
              case "symbol":
                node.removeAttribute(name);
                return;
              case "boolean":
                var prefix$10 = name.toLowerCase().slice(0, 5);
                if ("data-" !== prefix$10 && "aria-" !== prefix$10) {
                  node.removeAttribute(name);
                  return;
                }
            }
            node.setAttribute(name, "" + value);
          }
      }
      function setValueForKnownAttribute(node, name, value) {
        if (null === value) node.removeAttribute(name);
        else {
          switch (typeof value) {
            case "undefined":
            case "function":
            case "symbol":
            case "boolean":
              node.removeAttribute(name);
              return;
          }
          node.setAttribute(name, "" + value);
        }
      }
      function setValueForNamespacedAttribute(node, namespace, name, value) {
        if (null === value) node.removeAttribute(name);
        else {
          switch (typeof value) {
            case "undefined":
            case "function":
            case "symbol":
            case "boolean":
              node.removeAttribute(name);
              return;
          }
          node.setAttributeNS(namespace, name, "" + value);
        }
      }
      function getToStringValue(value) {
        switch (typeof value) {
          case "bigint":
          case "boolean":
          case "number":
          case "string":
          case "undefined":
            return value;
          case "object":
            return value;
          default:
            return "";
        }
      }
      function isCheckable(elem) {
        var type = elem.type;
        return (elem = elem.nodeName) && "input" === elem.toLowerCase() && ("checkbox" === type || "radio" === type);
      }
      function trackValueOnNode(node, valueField, currentValue) {
        var descriptor = Object.getOwnPropertyDescriptor(
          node.constructor.prototype,
          valueField
        );
        if (!node.hasOwnProperty(valueField) && "undefined" !== typeof descriptor && "function" === typeof descriptor.get && "function" === typeof descriptor.set) {
          var get = descriptor.get, set = descriptor.set;
          Object.defineProperty(node, valueField, {
            configurable: true,
            get: function() {
              return get.call(this);
            },
            set: function(value) {
              currentValue = "" + value;
              set.call(this, value);
            }
          });
          Object.defineProperty(node, valueField, {
            enumerable: descriptor.enumerable
          });
          return {
            getValue: function() {
              return currentValue;
            },
            setValue: function(value) {
              currentValue = "" + value;
            },
            stopTracking: function() {
              node._valueTracker = null;
              delete node[valueField];
            }
          };
        }
      }
      function track(node) {
        if (!node._valueTracker) {
          var valueField = isCheckable(node) ? "checked" : "value";
          node._valueTracker = trackValueOnNode(
            node,
            valueField,
            "" + node[valueField]
          );
        }
      }
      function updateValueIfChanged(node) {
        if (!node) return false;
        var tracker = node._valueTracker;
        if (!tracker) return true;
        var lastValue = tracker.getValue();
        var value = "";
        node && (value = isCheckable(node) ? node.checked ? "true" : "false" : node.value);
        node = value;
        return node !== lastValue ? (tracker.setValue(node), true) : false;
      }
      function getActiveElement(doc) {
        doc = doc || ("undefined" !== typeof document ? document : void 0);
        if ("undefined" === typeof doc) return null;
        try {
          return doc.activeElement || doc.body;
        } catch (e) {
          return doc.body;
        }
      }
      var escapeSelectorAttributeValueInsideDoubleQuotesRegex = /[\n"\\]/g;
      function escapeSelectorAttributeValueInsideDoubleQuotes(value) {
        return value.replace(
          escapeSelectorAttributeValueInsideDoubleQuotesRegex,
          function(ch) {
            return "\\" + ch.charCodeAt(0).toString(16) + " ";
          }
        );
      }
      function updateInput(element, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name) {
        element.name = "";
        null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type ? element.type = type : element.removeAttribute("type");
        if (null != value)
          if ("number" === type) {
            if (0 === value && "" === element.value || element.value != value)
              element.value = "" + getToStringValue(value);
          } else
            element.value !== "" + getToStringValue(value) && (element.value = "" + getToStringValue(value));
        else
          "submit" !== type && "reset" !== type || element.removeAttribute("value");
        null != value ? setDefaultValue(element, type, getToStringValue(value)) : null != defaultValue ? setDefaultValue(element, type, getToStringValue(defaultValue)) : null != lastDefaultValue && element.removeAttribute("value");
        null == checked && null != defaultChecked && (element.defaultChecked = !!defaultChecked);
        null != checked && (element.checked = checked && "function" !== typeof checked && "symbol" !== typeof checked);
        null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name ? element.name = "" + getToStringValue(name) : element.removeAttribute("name");
      }
      function initInput(element, value, defaultValue, checked, defaultChecked, type, name, isHydrating2) {
        null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type && (element.type = type);
        if (null != value || null != defaultValue) {
          if (!("submit" !== type && "reset" !== type || void 0 !== value && null !== value)) {
            track(element);
            return;
          }
          defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
          value = null != value ? "" + getToStringValue(value) : defaultValue;
          isHydrating2 || value === element.value || (element.value = value);
          element.defaultValue = value;
        }
        checked = null != checked ? checked : defaultChecked;
        checked = "function" !== typeof checked && "symbol" !== typeof checked && !!checked;
        element.checked = isHydrating2 ? element.checked : !!checked;
        element.defaultChecked = !!checked;
        null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name && (element.name = name);
        track(element);
      }
      function setDefaultValue(node, type, value) {
        "number" === type && getActiveElement(node.ownerDocument) === node || node.defaultValue === "" + value || (node.defaultValue = "" + value);
      }
      function updateOptions(node, multiple, propValue, setDefaultSelected) {
        node = node.options;
        if (multiple) {
          multiple = {};
          for (var i = 0; i < propValue.length; i++)
            multiple["$" + propValue[i]] = true;
          for (propValue = 0; propValue < node.length; propValue++)
            i = multiple.hasOwnProperty("$" + node[propValue].value), node[propValue].selected !== i && (node[propValue].selected = i), i && setDefaultSelected && (node[propValue].defaultSelected = true);
        } else {
          propValue = "" + getToStringValue(propValue);
          multiple = null;
          for (i = 0; i < node.length; i++) {
            if (node[i].value === propValue) {
              node[i].selected = true;
              setDefaultSelected && (node[i].defaultSelected = true);
              return;
            }
            null !== multiple || node[i].disabled || (multiple = node[i]);
          }
          null !== multiple && (multiple.selected = true);
        }
      }
      function updateTextarea(element, value, defaultValue) {
        if (null != value && (value = "" + getToStringValue(value), value !== element.value && (element.value = value), null == defaultValue)) {
          element.defaultValue !== value && (element.defaultValue = value);
          return;
        }
        element.defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
      }
      function initTextarea(element, value, defaultValue, children) {
        if (null == value) {
          if (null != children) {
            if (null != defaultValue) throw Error(formatProdErrorMessage(92));
            if (isArrayImpl(children)) {
              if (1 < children.length) throw Error(formatProdErrorMessage(93));
              children = children[0];
            }
            defaultValue = children;
          }
          null == defaultValue && (defaultValue = "");
          value = defaultValue;
        }
        defaultValue = getToStringValue(value);
        element.defaultValue = defaultValue;
        children = element.textContent;
        children === defaultValue && "" !== children && null !== children && (element.value = children);
        track(element);
      }
      function setTextContent(node, text) {
        if (text) {
          var firstChild = node.firstChild;
          if (firstChild && firstChild === node.lastChild && 3 === firstChild.nodeType) {
            firstChild.nodeValue = text;
            return;
          }
        }
        node.textContent = text;
      }
      var unitlessNumbers = new Set(
        "animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(
          " "
        )
      );
      function setValueForStyle(style2, styleName, value) {
        var isCustomProperty = 0 === styleName.indexOf("--");
        null == value || "boolean" === typeof value || "" === value ? isCustomProperty ? style2.setProperty(styleName, "") : "float" === styleName ? style2.cssFloat = "" : style2[styleName] = "" : isCustomProperty ? style2.setProperty(styleName, value) : "number" !== typeof value || 0 === value || unitlessNumbers.has(styleName) ? "float" === styleName ? style2.cssFloat = value : style2[styleName] = ("" + value).trim() : style2[styleName] = value + "px";
      }
      function setValueForStyles(node, styles, prevStyles) {
        if (null != styles && "object" !== typeof styles)
          throw Error(formatProdErrorMessage(62));
        node = node.style;
        if (null != prevStyles) {
          for (var styleName in prevStyles)
            !prevStyles.hasOwnProperty(styleName) || null != styles && styles.hasOwnProperty(styleName) || (0 === styleName.indexOf("--") ? node.setProperty(styleName, "") : "float" === styleName ? node.cssFloat = "" : node[styleName] = "");
          for (var styleName$16 in styles)
            styleName = styles[styleName$16], styles.hasOwnProperty(styleName$16) && prevStyles[styleName$16] !== styleName && setValueForStyle(node, styleName$16, styleName);
        } else
          for (var styleName$17 in styles)
            styles.hasOwnProperty(styleName$17) && setValueForStyle(node, styleName$17, styles[styleName$17]);
      }
      function isCustomElement(tagName) {
        if (-1 === tagName.indexOf("-")) return false;
        switch (tagName) {
          case "annotation-xml":
          case "color-profile":
          case "font-face":
          case "font-face-src":
          case "font-face-uri":
          case "font-face-format":
          case "font-face-name":
          case "missing-glyph":
            return false;
          default:
            return true;
        }
      }
      var aliases = /* @__PURE__ */ new Map([
        ["acceptCharset", "accept-charset"],
        ["htmlFor", "for"],
        ["httpEquiv", "http-equiv"],
        ["crossOrigin", "crossorigin"],
        ["accentHeight", "accent-height"],
        ["alignmentBaseline", "alignment-baseline"],
        ["arabicForm", "arabic-form"],
        ["baselineShift", "baseline-shift"],
        ["capHeight", "cap-height"],
        ["clipPath", "clip-path"],
        ["clipRule", "clip-rule"],
        ["colorInterpolation", "color-interpolation"],
        ["colorInterpolationFilters", "color-interpolation-filters"],
        ["colorProfile", "color-profile"],
        ["colorRendering", "color-rendering"],
        ["dominantBaseline", "dominant-baseline"],
        ["enableBackground", "enable-background"],
        ["fillOpacity", "fill-opacity"],
        ["fillRule", "fill-rule"],
        ["floodColor", "flood-color"],
        ["floodOpacity", "flood-opacity"],
        ["fontFamily", "font-family"],
        ["fontSize", "font-size"],
        ["fontSizeAdjust", "font-size-adjust"],
        ["fontStretch", "font-stretch"],
        ["fontStyle", "font-style"],
        ["fontVariant", "font-variant"],
        ["fontWeight", "font-weight"],
        ["glyphName", "glyph-name"],
        ["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
        ["glyphOrientationVertical", "glyph-orientation-vertical"],
        ["horizAdvX", "horiz-adv-x"],
        ["horizOriginX", "horiz-origin-x"],
        ["imageRendering", "image-rendering"],
        ["letterSpacing", "letter-spacing"],
        ["lightingColor", "lighting-color"],
        ["markerEnd", "marker-end"],
        ["markerMid", "marker-mid"],
        ["markerStart", "marker-start"],
        ["overlinePosition", "overline-position"],
        ["overlineThickness", "overline-thickness"],
        ["paintOrder", "paint-order"],
        ["panose-1", "panose-1"],
        ["pointerEvents", "pointer-events"],
        ["renderingIntent", "rendering-intent"],
        ["shapeRendering", "shape-rendering"],
        ["stopColor", "stop-color"],
        ["stopOpacity", "stop-opacity"],
        ["strikethroughPosition", "strikethrough-position"],
        ["strikethroughThickness", "strikethrough-thickness"],
        ["strokeDasharray", "stroke-dasharray"],
        ["strokeDashoffset", "stroke-dashoffset"],
        ["strokeLinecap", "stroke-linecap"],
        ["strokeLinejoin", "stroke-linejoin"],
        ["strokeMiterlimit", "stroke-miterlimit"],
        ["strokeOpacity", "stroke-opacity"],
        ["strokeWidth", "stroke-width"],
        ["textAnchor", "text-anchor"],
        ["textDecoration", "text-decoration"],
        ["textRendering", "text-rendering"],
        ["transformOrigin", "transform-origin"],
        ["underlinePosition", "underline-position"],
        ["underlineThickness", "underline-thickness"],
        ["unicodeBidi", "unicode-bidi"],
        ["unicodeRange", "unicode-range"],
        ["unitsPerEm", "units-per-em"],
        ["vAlphabetic", "v-alphabetic"],
        ["vHanging", "v-hanging"],
        ["vIdeographic", "v-ideographic"],
        ["vMathematical", "v-mathematical"],
        ["vectorEffect", "vector-effect"],
        ["vertAdvY", "vert-adv-y"],
        ["vertOriginX", "vert-origin-x"],
        ["vertOriginY", "vert-origin-y"],
        ["wordSpacing", "word-spacing"],
        ["writingMode", "writing-mode"],
        ["xmlnsXlink", "xmlns:xlink"],
        ["xHeight", "x-height"]
      ]);
      var isJavaScriptProtocol = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
      function sanitizeURL(url) {
        return isJavaScriptProtocol.test("" + url) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : url;
      }
      function noop$1() {
      }
      var currentReplayingEvent = null;
      function getEventTarget(nativeEvent) {
        nativeEvent = nativeEvent.target || nativeEvent.srcElement || window;
        nativeEvent.correspondingUseElement && (nativeEvent = nativeEvent.correspondingUseElement);
        return 3 === nativeEvent.nodeType ? nativeEvent.parentNode : nativeEvent;
      }
      var restoreTarget = null;
      var restoreQueue = null;
      function restoreStateOfTarget(target) {
        var internalInstance = getInstanceFromNode(target);
        if (internalInstance && (target = internalInstance.stateNode)) {
          var props = target[internalPropsKey] || null;
          a: switch (target = internalInstance.stateNode, internalInstance.type) {
            case "input":
              updateInput(
                target,
                props.value,
                props.defaultValue,
                props.defaultValue,
                props.checked,
                props.defaultChecked,
                props.type,
                props.name
              );
              internalInstance = props.name;
              if ("radio" === props.type && null != internalInstance) {
                for (props = target; props.parentNode; ) props = props.parentNode;
                props = props.querySelectorAll(
                  'input[name="' + escapeSelectorAttributeValueInsideDoubleQuotes(
                    "" + internalInstance
                  ) + '"][type="radio"]'
                );
                for (internalInstance = 0; internalInstance < props.length; internalInstance++) {
                  var otherNode = props[internalInstance];
                  if (otherNode !== target && otherNode.form === target.form) {
                    var otherProps = otherNode[internalPropsKey] || null;
                    if (!otherProps) throw Error(formatProdErrorMessage(90));
                    updateInput(
                      otherNode,
                      otherProps.value,
                      otherProps.defaultValue,
                      otherProps.defaultValue,
                      otherProps.checked,
                      otherProps.defaultChecked,
                      otherProps.type,
                      otherProps.name
                    );
                  }
                }
                for (internalInstance = 0; internalInstance < props.length; internalInstance++)
                  otherNode = props[internalInstance], otherNode.form === target.form && updateValueIfChanged(otherNode);
              }
              break a;
            case "textarea":
              updateTextarea(target, props.value, props.defaultValue);
              break a;
            case "select":
              internalInstance = props.value, null != internalInstance && updateOptions(target, !!props.multiple, internalInstance, false);
          }
        }
      }
      var isInsideEventHandler = false;
      function batchedUpdates$1(fn, a, b) {
        if (isInsideEventHandler) return fn(a, b);
        isInsideEventHandler = true;
        try {
          var JSCompiler_inline_result = fn(a);
          return JSCompiler_inline_result;
        } finally {
          if (isInsideEventHandler = false, null !== restoreTarget || null !== restoreQueue) {
            if (flushSyncWork$1(), restoreTarget && (a = restoreTarget, fn = restoreQueue, restoreQueue = restoreTarget = null, restoreStateOfTarget(a), fn))
              for (a = 0; a < fn.length; a++) restoreStateOfTarget(fn[a]);
          }
        }
      }
      function getListener(inst, registrationName) {
        var stateNode = inst.stateNode;
        if (null === stateNode) return null;
        var props = stateNode[internalPropsKey] || null;
        if (null === props) return null;
        stateNode = props[registrationName];
        a: switch (registrationName) {
          case "onClick":
          case "onClickCapture":
          case "onDoubleClick":
          case "onDoubleClickCapture":
          case "onMouseDown":
          case "onMouseDownCapture":
          case "onMouseMove":
          case "onMouseMoveCapture":
          case "onMouseUp":
          case "onMouseUpCapture":
          case "onMouseEnter":
            (props = !props.disabled) || (inst = inst.type, props = !("button" === inst || "input" === inst || "select" === inst || "textarea" === inst));
            inst = !props;
            break a;
          default:
            inst = false;
        }
        if (inst) return null;
        if (stateNode && "function" !== typeof stateNode)
          throw Error(
            formatProdErrorMessage(231, registrationName, typeof stateNode)
          );
        return stateNode;
      }
      var canUseDOM = !("undefined" === typeof window || "undefined" === typeof window.document || "undefined" === typeof window.document.createElement);
      var passiveBrowserEventsSupported = false;
      if (canUseDOM)
        try {
          options = {};
          Object.defineProperty(options, "passive", {
            get: function() {
              passiveBrowserEventsSupported = true;
            }
          });
          window.addEventListener("test", options, options);
          window.removeEventListener("test", options, options);
        } catch (e) {
          passiveBrowserEventsSupported = false;
        }
      var options;
      var root = null;
      var startText = null;
      var fallbackText = null;
      function getData() {
        if (fallbackText) return fallbackText;
        var start, startValue = startText, startLength = startValue.length, end, endValue = "value" in root ? root.value : root.textContent, endLength = endValue.length;
        for (start = 0; start < startLength && startValue[start] === endValue[start]; start++) ;
        var minEnd = startLength - start;
        for (end = 1; end <= minEnd && startValue[startLength - end] === endValue[endLength - end]; end++) ;
        return fallbackText = endValue.slice(start, 1 < end ? 1 - end : void 0);
      }
      function getEventCharCode(nativeEvent) {
        var keyCode = nativeEvent.keyCode;
        "charCode" in nativeEvent ? (nativeEvent = nativeEvent.charCode, 0 === nativeEvent && 13 === keyCode && (nativeEvent = 13)) : nativeEvent = keyCode;
        10 === nativeEvent && (nativeEvent = 13);
        return 32 <= nativeEvent || 13 === nativeEvent ? nativeEvent : 0;
      }
      function functionThatReturnsTrue() {
        return true;
      }
      function functionThatReturnsFalse() {
        return false;
      }
      function createSyntheticEvent(Interface) {
        function SyntheticBaseEvent(reactName, reactEventType, targetInst, nativeEvent, nativeEventTarget) {
          this._reactName = reactName;
          this._targetInst = targetInst;
          this.type = reactEventType;
          this.nativeEvent = nativeEvent;
          this.target = nativeEventTarget;
          this.currentTarget = null;
          for (var propName in Interface)
            Interface.hasOwnProperty(propName) && (reactName = Interface[propName], this[propName] = reactName ? reactName(nativeEvent) : nativeEvent[propName]);
          this.isDefaultPrevented = (null != nativeEvent.defaultPrevented ? nativeEvent.defaultPrevented : false === nativeEvent.returnValue) ? functionThatReturnsTrue : functionThatReturnsFalse;
          this.isPropagationStopped = functionThatReturnsFalse;
          return this;
        }
        assign(SyntheticBaseEvent.prototype, {
          preventDefault: function() {
            this.defaultPrevented = true;
            var event = this.nativeEvent;
            event && (event.preventDefault ? event.preventDefault() : "unknown" !== typeof event.returnValue && (event.returnValue = false), this.isDefaultPrevented = functionThatReturnsTrue);
          },
          stopPropagation: function() {
            var event = this.nativeEvent;
            event && (event.stopPropagation ? event.stopPropagation() : "unknown" !== typeof event.cancelBubble && (event.cancelBubble = true), this.isPropagationStopped = functionThatReturnsTrue);
          },
          persist: function() {
          },
          isPersistent: functionThatReturnsTrue
        });
        return SyntheticBaseEvent;
      }
      var EventInterface = {
        eventPhase: 0,
        bubbles: 0,
        cancelable: 0,
        timeStamp: function(event) {
          return event.timeStamp || Date.now();
        },
        defaultPrevented: 0,
        isTrusted: 0
      };
      var SyntheticEvent = createSyntheticEvent(EventInterface);
      var UIEventInterface = assign({}, EventInterface, { view: 0, detail: 0 });
      var SyntheticUIEvent = createSyntheticEvent(UIEventInterface);
      var lastMovementX;
      var lastMovementY;
      var lastMouseEvent;
      var MouseEventInterface = assign({}, UIEventInterface, {
        screenX: 0,
        screenY: 0,
        clientX: 0,
        clientY: 0,
        pageX: 0,
        pageY: 0,
        ctrlKey: 0,
        shiftKey: 0,
        altKey: 0,
        metaKey: 0,
        getModifierState: getEventModifierState,
        button: 0,
        buttons: 0,
        relatedTarget: function(event) {
          return void 0 === event.relatedTarget ? event.fromElement === event.srcElement ? event.toElement : event.fromElement : event.relatedTarget;
        },
        movementX: function(event) {
          if ("movementX" in event) return event.movementX;
          event !== lastMouseEvent && (lastMouseEvent && "mousemove" === event.type ? (lastMovementX = event.screenX - lastMouseEvent.screenX, lastMovementY = event.screenY - lastMouseEvent.screenY) : lastMovementY = lastMovementX = 0, lastMouseEvent = event);
          return lastMovementX;
        },
        movementY: function(event) {
          return "movementY" in event ? event.movementY : lastMovementY;
        }
      });
      var SyntheticMouseEvent = createSyntheticEvent(MouseEventInterface);
      var DragEventInterface = assign({}, MouseEventInterface, { dataTransfer: 0 });
      var SyntheticDragEvent = createSyntheticEvent(DragEventInterface);
      var FocusEventInterface = assign({}, UIEventInterface, { relatedTarget: 0 });
      var SyntheticFocusEvent = createSyntheticEvent(FocusEventInterface);
      var AnimationEventInterface = assign({}, EventInterface, {
        animationName: 0,
        elapsedTime: 0,
        pseudoElement: 0
      });
      var SyntheticAnimationEvent = createSyntheticEvent(AnimationEventInterface);
      var ClipboardEventInterface = assign({}, EventInterface, {
        clipboardData: function(event) {
          return "clipboardData" in event ? event.clipboardData : window.clipboardData;
        }
      });
      var SyntheticClipboardEvent = createSyntheticEvent(ClipboardEventInterface);
      var CompositionEventInterface = assign({}, EventInterface, { data: 0 });
      var SyntheticCompositionEvent = createSyntheticEvent(CompositionEventInterface);
      var normalizeKey = {
        Esc: "Escape",
        Spacebar: " ",
        Left: "ArrowLeft",
        Up: "ArrowUp",
        Right: "ArrowRight",
        Down: "ArrowDown",
        Del: "Delete",
        Win: "OS",
        Menu: "ContextMenu",
        Apps: "ContextMenu",
        Scroll: "ScrollLock",
        MozPrintableKey: "Unidentified"
      };
      var translateToKey = {
        8: "Backspace",
        9: "Tab",
        12: "Clear",
        13: "Enter",
        16: "Shift",
        17: "Control",
        18: "Alt",
        19: "Pause",
        20: "CapsLock",
        27: "Escape",
        32: " ",
        33: "PageUp",
        34: "PageDown",
        35: "End",
        36: "Home",
        37: "ArrowLeft",
        38: "ArrowUp",
        39: "ArrowRight",
        40: "ArrowDown",
        45: "Insert",
        46: "Delete",
        112: "F1",
        113: "F2",
        114: "F3",
        115: "F4",
        116: "F5",
        117: "F6",
        118: "F7",
        119: "F8",
        120: "F9",
        121: "F10",
        122: "F11",
        123: "F12",
        144: "NumLock",
        145: "ScrollLock",
        224: "Meta"
      };
      var modifierKeyToProp = {
        Alt: "altKey",
        Control: "ctrlKey",
        Meta: "metaKey",
        Shift: "shiftKey"
      };
      function modifierStateGetter(keyArg) {
        var nativeEvent = this.nativeEvent;
        return nativeEvent.getModifierState ? nativeEvent.getModifierState(keyArg) : (keyArg = modifierKeyToProp[keyArg]) ? !!nativeEvent[keyArg] : false;
      }
      function getEventModifierState() {
        return modifierStateGetter;
      }
      var KeyboardEventInterface = assign({}, UIEventInterface, {
        key: function(nativeEvent) {
          if (nativeEvent.key) {
            var key = normalizeKey[nativeEvent.key] || nativeEvent.key;
            if ("Unidentified" !== key) return key;
          }
          return "keypress" === nativeEvent.type ? (nativeEvent = getEventCharCode(nativeEvent), 13 === nativeEvent ? "Enter" : String.fromCharCode(nativeEvent)) : "keydown" === nativeEvent.type || "keyup" === nativeEvent.type ? translateToKey[nativeEvent.keyCode] || "Unidentified" : "";
        },
        code: 0,
        location: 0,
        ctrlKey: 0,
        shiftKey: 0,
        altKey: 0,
        metaKey: 0,
        repeat: 0,
        locale: 0,
        getModifierState: getEventModifierState,
        charCode: function(event) {
          return "keypress" === event.type ? getEventCharCode(event) : 0;
        },
        keyCode: function(event) {
          return "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
        },
        which: function(event) {
          return "keypress" === event.type ? getEventCharCode(event) : "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
        }
      });
      var SyntheticKeyboardEvent = createSyntheticEvent(KeyboardEventInterface);
      var PointerEventInterface = assign({}, MouseEventInterface, {
        pointerId: 0,
        width: 0,
        height: 0,
        pressure: 0,
        tangentialPressure: 0,
        tiltX: 0,
        tiltY: 0,
        twist: 0,
        pointerType: 0,
        isPrimary: 0
      });
      var SyntheticPointerEvent = createSyntheticEvent(PointerEventInterface);
      var TouchEventInterface = assign({}, UIEventInterface, {
        touches: 0,
        targetTouches: 0,
        changedTouches: 0,
        altKey: 0,
        metaKey: 0,
        ctrlKey: 0,
        shiftKey: 0,
        getModifierState: getEventModifierState
      });
      var SyntheticTouchEvent = createSyntheticEvent(TouchEventInterface);
      var TransitionEventInterface = assign({}, EventInterface, {
        propertyName: 0,
        elapsedTime: 0,
        pseudoElement: 0
      });
      var SyntheticTransitionEvent = createSyntheticEvent(TransitionEventInterface);
      var WheelEventInterface = assign({}, MouseEventInterface, {
        deltaX: function(event) {
          return "deltaX" in event ? event.deltaX : "wheelDeltaX" in event ? -event.wheelDeltaX : 0;
        },
        deltaY: function(event) {
          return "deltaY" in event ? event.deltaY : "wheelDeltaY" in event ? -event.wheelDeltaY : "wheelDelta" in event ? -event.wheelDelta : 0;
        },
        deltaZ: 0,
        deltaMode: 0
      });
      var SyntheticWheelEvent = createSyntheticEvent(WheelEventInterface);
      var ToggleEventInterface = assign({}, EventInterface, {
        newState: 0,
        oldState: 0
      });
      var SyntheticToggleEvent = createSyntheticEvent(ToggleEventInterface);
      var END_KEYCODES = [9, 13, 27, 32];
      var canUseCompositionEvent = canUseDOM && "CompositionEvent" in window;
      var documentMode = null;
      canUseDOM && "documentMode" in document && (documentMode = document.documentMode);
      var canUseTextInputEvent = canUseDOM && "TextEvent" in window && !documentMode;
      var useFallbackCompositionData = canUseDOM && (!canUseCompositionEvent || documentMode && 8 < documentMode && 11 >= documentMode);
      var SPACEBAR_CHAR = String.fromCharCode(32);
      var hasSpaceKeypress = false;
      function isFallbackCompositionEnd(domEventName, nativeEvent) {
        switch (domEventName) {
          case "keyup":
            return -1 !== END_KEYCODES.indexOf(nativeEvent.keyCode);
          case "keydown":
            return 229 !== nativeEvent.keyCode;
          case "keypress":
          case "mousedown":
          case "focusout":
            return true;
          default:
            return false;
        }
      }
      function getDataFromCustomEvent(nativeEvent) {
        nativeEvent = nativeEvent.detail;
        return "object" === typeof nativeEvent && "data" in nativeEvent ? nativeEvent.data : null;
      }
      var isComposing = false;
      function getNativeBeforeInputChars(domEventName, nativeEvent) {
        switch (domEventName) {
          case "compositionend":
            return getDataFromCustomEvent(nativeEvent);
          case "keypress":
            if (32 !== nativeEvent.which) return null;
            hasSpaceKeypress = true;
            return SPACEBAR_CHAR;
          case "textInput":
            return domEventName = nativeEvent.data, domEventName === SPACEBAR_CHAR && hasSpaceKeypress ? null : domEventName;
          default:
            return null;
        }
      }
      function getFallbackBeforeInputChars(domEventName, nativeEvent) {
        if (isComposing)
          return "compositionend" === domEventName || !canUseCompositionEvent && isFallbackCompositionEnd(domEventName, nativeEvent) ? (domEventName = getData(), fallbackText = startText = root = null, isComposing = false, domEventName) : null;
        switch (domEventName) {
          case "paste":
            return null;
          case "keypress":
            if (!(nativeEvent.ctrlKey || nativeEvent.altKey || nativeEvent.metaKey) || nativeEvent.ctrlKey && nativeEvent.altKey) {
              if (nativeEvent.char && 1 < nativeEvent.char.length)
                return nativeEvent.char;
              if (nativeEvent.which) return String.fromCharCode(nativeEvent.which);
            }
            return null;
          case "compositionend":
            return useFallbackCompositionData && "ko" !== nativeEvent.locale ? null : nativeEvent.data;
          default:
            return null;
        }
      }
      var supportedInputTypes = {
        color: true,
        date: true,
        datetime: true,
        "datetime-local": true,
        email: true,
        month: true,
        number: true,
        password: true,
        range: true,
        search: true,
        tel: true,
        text: true,
        time: true,
        url: true,
        week: true
      };
      function isTextInputElement(elem) {
        var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
        return "input" === nodeName ? !!supportedInputTypes[elem.type] : "textarea" === nodeName ? true : false;
      }
      function createAndAccumulateChangeEvent(dispatchQueue, inst, nativeEvent, target) {
        restoreTarget ? restoreQueue ? restoreQueue.push(target) : restoreQueue = [target] : restoreTarget = target;
        inst = accumulateTwoPhaseListeners(inst, "onChange");
        0 < inst.length && (nativeEvent = new SyntheticEvent(
          "onChange",
          "change",
          null,
          nativeEvent,
          target
        ), dispatchQueue.push({ event: nativeEvent, listeners: inst }));
      }
      var activeElement$1 = null;
      var activeElementInst$1 = null;
      function runEventInBatch(dispatchQueue) {
        processDispatchQueue(dispatchQueue, 0);
      }
      function getInstIfValueChanged(targetInst) {
        var targetNode = getNodeFromInstance(targetInst);
        if (updateValueIfChanged(targetNode)) return targetInst;
      }
      function getTargetInstForChangeEvent(domEventName, targetInst) {
        if ("change" === domEventName) return targetInst;
      }
      var isInputEventSupported = false;
      if (canUseDOM) {
        if (canUseDOM) {
          isSupported$jscomp$inline_427 = "oninput" in document;
          if (!isSupported$jscomp$inline_427) {
            element$jscomp$inline_428 = document.createElement("div");
            element$jscomp$inline_428.setAttribute("oninput", "return;");
            isSupported$jscomp$inline_427 = "function" === typeof element$jscomp$inline_428.oninput;
          }
          JSCompiler_inline_result$jscomp$286 = isSupported$jscomp$inline_427;
        } else JSCompiler_inline_result$jscomp$286 = false;
        isInputEventSupported = JSCompiler_inline_result$jscomp$286 && (!document.documentMode || 9 < document.documentMode);
      }
      var JSCompiler_inline_result$jscomp$286;
      var isSupported$jscomp$inline_427;
      var element$jscomp$inline_428;
      function stopWatchingForValueChange() {
        activeElement$1 && (activeElement$1.detachEvent("onpropertychange", handlePropertyChange), activeElementInst$1 = activeElement$1 = null);
      }
      function handlePropertyChange(nativeEvent) {
        if ("value" === nativeEvent.propertyName && getInstIfValueChanged(activeElementInst$1)) {
          var dispatchQueue = [];
          createAndAccumulateChangeEvent(
            dispatchQueue,
            activeElementInst$1,
            nativeEvent,
            getEventTarget(nativeEvent)
          );
          batchedUpdates$1(runEventInBatch, dispatchQueue);
        }
      }
      function handleEventsForInputEventPolyfill(domEventName, target, targetInst) {
        "focusin" === domEventName ? (stopWatchingForValueChange(), activeElement$1 = target, activeElementInst$1 = targetInst, activeElement$1.attachEvent("onpropertychange", handlePropertyChange)) : "focusout" === domEventName && stopWatchingForValueChange();
      }
      function getTargetInstForInputEventPolyfill(domEventName) {
        if ("selectionchange" === domEventName || "keyup" === domEventName || "keydown" === domEventName)
          return getInstIfValueChanged(activeElementInst$1);
      }
      function getTargetInstForClickEvent(domEventName, targetInst) {
        if ("click" === domEventName) return getInstIfValueChanged(targetInst);
      }
      function getTargetInstForInputOrChangeEvent(domEventName, targetInst) {
        if ("input" === domEventName || "change" === domEventName)
          return getInstIfValueChanged(targetInst);
      }
      function is(x, y) {
        return x === y && (0 !== x || 1 / x === 1 / y) || x !== x && y !== y;
      }
      var objectIs = "function" === typeof Object.is ? Object.is : is;
      function shallowEqual(objA, objB) {
        if (objectIs(objA, objB)) return true;
        if ("object" !== typeof objA || null === objA || "object" !== typeof objB || null === objB)
          return false;
        var keysA = Object.keys(objA), keysB = Object.keys(objB);
        if (keysA.length !== keysB.length) return false;
        for (keysB = 0; keysB < keysA.length; keysB++) {
          var currentKey = keysA[keysB];
          if (!hasOwnProperty.call(objB, currentKey) || !objectIs(objA[currentKey], objB[currentKey]))
            return false;
        }
        return true;
      }
      function getLeafNode(node) {
        for (; node && node.firstChild; ) node = node.firstChild;
        return node;
      }
      function getNodeForCharacterOffset(root2, offset) {
        var node = getLeafNode(root2);
        root2 = 0;
        for (var nodeEnd; node; ) {
          if (3 === node.nodeType) {
            nodeEnd = root2 + node.textContent.length;
            if (root2 <= offset && nodeEnd >= offset)
              return { node, offset: offset - root2 };
            root2 = nodeEnd;
          }
          a: {
            for (; node; ) {
              if (node.nextSibling) {
                node = node.nextSibling;
                break a;
              }
              node = node.parentNode;
            }
            node = void 0;
          }
          node = getLeafNode(node);
        }
      }
      function containsNode(outerNode, innerNode) {
        return outerNode && innerNode ? outerNode === innerNode ? true : outerNode && 3 === outerNode.nodeType ? false : innerNode && 3 === innerNode.nodeType ? containsNode(outerNode, innerNode.parentNode) : "contains" in outerNode ? outerNode.contains(innerNode) : outerNode.compareDocumentPosition ? !!(outerNode.compareDocumentPosition(innerNode) & 16) : false : false;
      }
      function getActiveElementDeep(containerInfo) {
        containerInfo = null != containerInfo && null != containerInfo.ownerDocument && null != containerInfo.ownerDocument.defaultView ? containerInfo.ownerDocument.defaultView : window;
        for (var element = getActiveElement(containerInfo.document); element instanceof containerInfo.HTMLIFrameElement; ) {
          try {
            var JSCompiler_inline_result = "string" === typeof element.contentWindow.location.href;
          } catch (err) {
            JSCompiler_inline_result = false;
          }
          if (JSCompiler_inline_result) containerInfo = element.contentWindow;
          else break;
          element = getActiveElement(containerInfo.document);
        }
        return element;
      }
      function hasSelectionCapabilities(elem) {
        var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
        return nodeName && ("input" === nodeName && ("text" === elem.type || "search" === elem.type || "tel" === elem.type || "url" === elem.type || "password" === elem.type) || "textarea" === nodeName || "true" === elem.contentEditable);
      }
      var skipSelectionChangeEvent = canUseDOM && "documentMode" in document && 11 >= document.documentMode;
      var activeElement = null;
      var activeElementInst = null;
      var lastSelection = null;
      var mouseDown = false;
      function constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget) {
        var doc = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget.document : 9 === nativeEventTarget.nodeType ? nativeEventTarget : nativeEventTarget.ownerDocument;
        mouseDown || null == activeElement || activeElement !== getActiveElement(doc) || (doc = activeElement, "selectionStart" in doc && hasSelectionCapabilities(doc) ? doc = { start: doc.selectionStart, end: doc.selectionEnd } : (doc = (doc.ownerDocument && doc.ownerDocument.defaultView || window).getSelection(), doc = {
          anchorNode: doc.anchorNode,
          anchorOffset: doc.anchorOffset,
          focusNode: doc.focusNode,
          focusOffset: doc.focusOffset
        }), lastSelection && shallowEqual(lastSelection, doc) || (lastSelection = doc, doc = accumulateTwoPhaseListeners(activeElementInst, "onSelect"), 0 < doc.length && (nativeEvent = new SyntheticEvent(
          "onSelect",
          "select",
          null,
          nativeEvent,
          nativeEventTarget
        ), dispatchQueue.push({ event: nativeEvent, listeners: doc }), nativeEvent.target = activeElement)));
      }
      function makePrefixMap(styleProp, eventName) {
        var prefixes = {};
        prefixes[styleProp.toLowerCase()] = eventName.toLowerCase();
        prefixes["Webkit" + styleProp] = "webkit" + eventName;
        prefixes["Moz" + styleProp] = "moz" + eventName;
        return prefixes;
      }
      var vendorPrefixes = {
        animationend: makePrefixMap("Animation", "AnimationEnd"),
        animationiteration: makePrefixMap("Animation", "AnimationIteration"),
        animationstart: makePrefixMap("Animation", "AnimationStart"),
        transitionrun: makePrefixMap("Transition", "TransitionRun"),
        transitionstart: makePrefixMap("Transition", "TransitionStart"),
        transitioncancel: makePrefixMap("Transition", "TransitionCancel"),
        transitionend: makePrefixMap("Transition", "TransitionEnd")
      };
      var prefixedEventNames = {};
      var style = {};
      canUseDOM && (style = document.createElement("div").style, "AnimationEvent" in window || (delete vendorPrefixes.animationend.animation, delete vendorPrefixes.animationiteration.animation, delete vendorPrefixes.animationstart.animation), "TransitionEvent" in window || delete vendorPrefixes.transitionend.transition);
      function getVendorPrefixedEventName(eventName) {
        if (prefixedEventNames[eventName]) return prefixedEventNames[eventName];
        if (!vendorPrefixes[eventName]) return eventName;
        var prefixMap = vendorPrefixes[eventName], styleProp;
        for (styleProp in prefixMap)
          if (prefixMap.hasOwnProperty(styleProp) && styleProp in style)
            return prefixedEventNames[eventName] = prefixMap[styleProp];
        return eventName;
      }
      var ANIMATION_END = getVendorPrefixedEventName("animationend");
      var ANIMATION_ITERATION = getVendorPrefixedEventName("animationiteration");
      var ANIMATION_START = getVendorPrefixedEventName("animationstart");
      var TRANSITION_RUN = getVendorPrefixedEventName("transitionrun");
      var TRANSITION_START = getVendorPrefixedEventName("transitionstart");
      var TRANSITION_CANCEL = getVendorPrefixedEventName("transitioncancel");
      var TRANSITION_END = getVendorPrefixedEventName("transitionend");
      var topLevelEventsToReactNames = /* @__PURE__ */ new Map();
      var simpleEventPluginEvents = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(
        " "
      );
      simpleEventPluginEvents.push("scrollEnd");
      function registerSimpleEvent(domEventName, reactName) {
        topLevelEventsToReactNames.set(domEventName, reactName);
        registerTwoPhaseEvent(reactName, [domEventName]);
      }
      var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
        if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
          var event = new window.ErrorEvent("error", {
            bubbles: true,
            cancelable: true,
            message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
            error
          });
          if (!window.dispatchEvent(event)) return;
        } else if ("object" === typeof process && "function" === typeof process.emit) {
          process.emit("uncaughtException", error);
          return;
        }
        console.error(error);
      };
      var concurrentQueues = [];
      var concurrentQueuesIndex = 0;
      var concurrentlyUpdatedLanes = 0;
      function finishQueueingConcurrentUpdates() {
        for (var endIndex = concurrentQueuesIndex, i = concurrentlyUpdatedLanes = concurrentQueuesIndex = 0; i < endIndex; ) {
          var fiber = concurrentQueues[i];
          concurrentQueues[i++] = null;
          var queue = concurrentQueues[i];
          concurrentQueues[i++] = null;
          var update = concurrentQueues[i];
          concurrentQueues[i++] = null;
          var lane = concurrentQueues[i];
          concurrentQueues[i++] = null;
          if (null !== queue && null !== update) {
            var pending = queue.pending;
            null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
            queue.pending = update;
          }
          0 !== lane && markUpdateLaneFromFiberToRoot(fiber, update, lane);
        }
      }
      function enqueueUpdate$1(fiber, queue, update, lane) {
        concurrentQueues[concurrentQueuesIndex++] = fiber;
        concurrentQueues[concurrentQueuesIndex++] = queue;
        concurrentQueues[concurrentQueuesIndex++] = update;
        concurrentQueues[concurrentQueuesIndex++] = lane;
        concurrentlyUpdatedLanes |= lane;
        fiber.lanes |= lane;
        fiber = fiber.alternate;
        null !== fiber && (fiber.lanes |= lane);
      }
      function enqueueConcurrentHookUpdate(fiber, queue, update, lane) {
        enqueueUpdate$1(fiber, queue, update, lane);
        return getRootForUpdatedFiber(fiber);
      }
      function enqueueConcurrentRenderForLane(fiber, lane) {
        enqueueUpdate$1(fiber, null, null, lane);
        return getRootForUpdatedFiber(fiber);
      }
      function markUpdateLaneFromFiberToRoot(sourceFiber, update, lane) {
        sourceFiber.lanes |= lane;
        var alternate = sourceFiber.alternate;
        null !== alternate && (alternate.lanes |= lane);
        for (var isHidden = false, parent = sourceFiber.return; null !== parent; )
          parent.childLanes |= lane, alternate = parent.alternate, null !== alternate && (alternate.childLanes |= lane), 22 === parent.tag && (sourceFiber = parent.stateNode, null === sourceFiber || sourceFiber._visibility & 1 || (isHidden = true)), sourceFiber = parent, parent = parent.return;
        return 3 === sourceFiber.tag ? (parent = sourceFiber.stateNode, isHidden && null !== update && (isHidden = 31 - clz32(lane), sourceFiber = parent.hiddenUpdates, alternate = sourceFiber[isHidden], null === alternate ? sourceFiber[isHidden] = [update] : alternate.push(update), update.lane = lane | 536870912), parent) : null;
      }
      function getRootForUpdatedFiber(sourceFiber) {
        if (50 < nestedUpdateCount)
          throw nestedUpdateCount = 0, rootWithNestedUpdates = null, Error(formatProdErrorMessage(185));
        for (var parent = sourceFiber.return; null !== parent; )
          sourceFiber = parent, parent = sourceFiber.return;
        return 3 === sourceFiber.tag ? sourceFiber.stateNode : null;
      }
      var emptyContextObject = {};
      function FiberNode(tag, pendingProps, key, mode) {
        this.tag = tag;
        this.key = key;
        this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null;
        this.index = 0;
        this.refCleanup = this.ref = null;
        this.pendingProps = pendingProps;
        this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null;
        this.mode = mode;
        this.subtreeFlags = this.flags = 0;
        this.deletions = null;
        this.childLanes = this.lanes = 0;
        this.alternate = null;
      }
      function createFiberImplClass(tag, pendingProps, key, mode) {
        return new FiberNode(tag, pendingProps, key, mode);
      }
      function shouldConstruct(Component) {
        Component = Component.prototype;
        return !(!Component || !Component.isReactComponent);
      }
      function createWorkInProgress(current, pendingProps) {
        var workInProgress2 = current.alternate;
        null === workInProgress2 ? (workInProgress2 = createFiberImplClass(
          current.tag,
          pendingProps,
          current.key,
          current.mode
        ), workInProgress2.elementType = current.elementType, workInProgress2.type = current.type, workInProgress2.stateNode = current.stateNode, workInProgress2.alternate = current, current.alternate = workInProgress2) : (workInProgress2.pendingProps = pendingProps, workInProgress2.type = current.type, workInProgress2.flags = 0, workInProgress2.subtreeFlags = 0, workInProgress2.deletions = null);
        workInProgress2.flags = current.flags & 65011712;
        workInProgress2.childLanes = current.childLanes;
        workInProgress2.lanes = current.lanes;
        workInProgress2.child = current.child;
        workInProgress2.memoizedProps = current.memoizedProps;
        workInProgress2.memoizedState = current.memoizedState;
        workInProgress2.updateQueue = current.updateQueue;
        pendingProps = current.dependencies;
        workInProgress2.dependencies = null === pendingProps ? null : { lanes: pendingProps.lanes, firstContext: pendingProps.firstContext };
        workInProgress2.sibling = current.sibling;
        workInProgress2.index = current.index;
        workInProgress2.ref = current.ref;
        workInProgress2.refCleanup = current.refCleanup;
        return workInProgress2;
      }
      function resetWorkInProgress(workInProgress2, renderLanes2) {
        workInProgress2.flags &= 65011714;
        var current = workInProgress2.alternate;
        null === current ? (workInProgress2.childLanes = 0, workInProgress2.lanes = renderLanes2, workInProgress2.child = null, workInProgress2.subtreeFlags = 0, workInProgress2.memoizedProps = null, workInProgress2.memoizedState = null, workInProgress2.updateQueue = null, workInProgress2.dependencies = null, workInProgress2.stateNode = null) : (workInProgress2.childLanes = current.childLanes, workInProgress2.lanes = current.lanes, workInProgress2.child = current.child, workInProgress2.subtreeFlags = 0, workInProgress2.deletions = null, workInProgress2.memoizedProps = current.memoizedProps, workInProgress2.memoizedState = current.memoizedState, workInProgress2.updateQueue = current.updateQueue, workInProgress2.type = current.type, renderLanes2 = current.dependencies, workInProgress2.dependencies = null === renderLanes2 ? null : {
          lanes: renderLanes2.lanes,
          firstContext: renderLanes2.firstContext
        });
        return workInProgress2;
      }
      function createFiberFromTypeAndProps(type, key, pendingProps, owner, mode, lanes) {
        var fiberTag = 0;
        owner = type;
        if ("function" === typeof type) shouldConstruct(type) && (fiberTag = 1);
        else if ("string" === typeof type)
          fiberTag = isHostHoistableType(
            type,
            pendingProps,
            contextStackCursor.current
          ) ? 26 : "html" === type || "head" === type || "body" === type ? 27 : 5;
        else
          a: switch (type) {
            case REACT_ACTIVITY_TYPE:
              return type = createFiberImplClass(31, pendingProps, key, mode), type.elementType = REACT_ACTIVITY_TYPE, type.lanes = lanes, type;
            case REACT_FRAGMENT_TYPE:
              return createFiberFromFragment(pendingProps.children, mode, lanes, key);
            case REACT_STRICT_MODE_TYPE:
              fiberTag = 8;
              mode |= 24;
              break;
            case REACT_PROFILER_TYPE:
              return type = createFiberImplClass(12, pendingProps, key, mode | 2), type.elementType = REACT_PROFILER_TYPE, type.lanes = lanes, type;
            case REACT_SUSPENSE_TYPE:
              return type = createFiberImplClass(13, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_TYPE, type.lanes = lanes, type;
            case REACT_SUSPENSE_LIST_TYPE:
              return type = createFiberImplClass(19, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_LIST_TYPE, type.lanes = lanes, type;
            default:
              if ("object" === typeof type && null !== type)
                switch (type.$$typeof) {
                  case REACT_CONTEXT_TYPE:
                    fiberTag = 10;
                    break a;
                  case REACT_CONSUMER_TYPE:
                    fiberTag = 9;
                    break a;
                  case REACT_FORWARD_REF_TYPE:
                    fiberTag = 11;
                    break a;
                  case REACT_MEMO_TYPE:
                    fiberTag = 14;
                    break a;
                  case REACT_LAZY_TYPE:
                    fiberTag = 16;
                    owner = null;
                    break a;
                }
              fiberTag = 29;
              pendingProps = Error(
                formatProdErrorMessage(130, null === type ? "null" : typeof type, "")
              );
              owner = null;
          }
        key = createFiberImplClass(fiberTag, pendingProps, key, mode);
        key.elementType = type;
        key.type = owner;
        key.lanes = lanes;
        return key;
      }
      function createFiberFromFragment(elements, mode, lanes, key) {
        elements = createFiberImplClass(7, elements, key, mode);
        elements.lanes = lanes;
        return elements;
      }
      function createFiberFromText(content, mode, lanes) {
        content = createFiberImplClass(6, content, null, mode);
        content.lanes = lanes;
        return content;
      }
      function createFiberFromDehydratedFragment(dehydratedNode) {
        var fiber = createFiberImplClass(18, null, null, 0);
        fiber.stateNode = dehydratedNode;
        return fiber;
      }
      function createFiberFromPortal(portal, mode, lanes) {
        mode = createFiberImplClass(
          4,
          null !== portal.children ? portal.children : [],
          portal.key,
          mode
        );
        mode.lanes = lanes;
        mode.stateNode = {
          containerInfo: portal.containerInfo,
          pendingChildren: null,
          implementation: portal.implementation
        };
        return mode;
      }
      var CapturedStacks = /* @__PURE__ */ new WeakMap();
      function createCapturedValueAtFiber(value, source) {
        if ("object" === typeof value && null !== value) {
          var existing = CapturedStacks.get(value);
          if (void 0 !== existing) return existing;
          source = {
            value,
            source,
            stack: getStackByFiberInDevAndProd(source)
          };
          CapturedStacks.set(value, source);
          return source;
        }
        return {
          value,
          source,
          stack: getStackByFiberInDevAndProd(source)
        };
      }
      var forkStack = [];
      var forkStackIndex = 0;
      var treeForkProvider = null;
      var treeForkCount = 0;
      var idStack = [];
      var idStackIndex = 0;
      var treeContextProvider = null;
      var treeContextId = 1;
      var treeContextOverflow = "";
      function pushTreeFork(workInProgress2, totalChildren) {
        forkStack[forkStackIndex++] = treeForkCount;
        forkStack[forkStackIndex++] = treeForkProvider;
        treeForkProvider = workInProgress2;
        treeForkCount = totalChildren;
      }
      function pushTreeId(workInProgress2, totalChildren, index2) {
        idStack[idStackIndex++] = treeContextId;
        idStack[idStackIndex++] = treeContextOverflow;
        idStack[idStackIndex++] = treeContextProvider;
        treeContextProvider = workInProgress2;
        var baseIdWithLeadingBit = treeContextId;
        workInProgress2 = treeContextOverflow;
        var baseLength = 32 - clz32(baseIdWithLeadingBit) - 1;
        baseIdWithLeadingBit &= ~(1 << baseLength);
        index2 += 1;
        var length = 32 - clz32(totalChildren) + baseLength;
        if (30 < length) {
          var numberOfOverflowBits = baseLength - baseLength % 5;
          length = (baseIdWithLeadingBit & (1 << numberOfOverflowBits) - 1).toString(32);
          baseIdWithLeadingBit >>= numberOfOverflowBits;
          baseLength -= numberOfOverflowBits;
          treeContextId = 1 << 32 - clz32(totalChildren) + baseLength | index2 << baseLength | baseIdWithLeadingBit;
          treeContextOverflow = length + workInProgress2;
        } else
          treeContextId = 1 << length | index2 << baseLength | baseIdWithLeadingBit, treeContextOverflow = workInProgress2;
      }
      function pushMaterializedTreeId(workInProgress2) {
        null !== workInProgress2.return && (pushTreeFork(workInProgress2, 1), pushTreeId(workInProgress2, 1, 0));
      }
      function popTreeContext(workInProgress2) {
        for (; workInProgress2 === treeForkProvider; )
          treeForkProvider = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null, treeForkCount = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null;
        for (; workInProgress2 === treeContextProvider; )
          treeContextProvider = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextOverflow = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextId = idStack[--idStackIndex], idStack[idStackIndex] = null;
      }
      function restoreSuspendedTreeContext(workInProgress2, suspendedContext) {
        idStack[idStackIndex++] = treeContextId;
        idStack[idStackIndex++] = treeContextOverflow;
        idStack[idStackIndex++] = treeContextProvider;
        treeContextId = suspendedContext.id;
        treeContextOverflow = suspendedContext.overflow;
        treeContextProvider = workInProgress2;
      }
      var hydrationParentFiber = null;
      var nextHydratableInstance = null;
      var isHydrating = false;
      var hydrationErrors = null;
      var rootOrSingletonContext = false;
      var HydrationMismatchException = Error(formatProdErrorMessage(519));
      function throwOnHydrationMismatch(fiber) {
        var error = Error(
          formatProdErrorMessage(
            418,
            1 < arguments.length && void 0 !== arguments[1] && arguments[1] ? "text" : "HTML",
            ""
          )
        );
        queueHydrationError(createCapturedValueAtFiber(error, fiber));
        throw HydrationMismatchException;
      }
      function prepareToHydrateHostInstance(fiber) {
        var instance = fiber.stateNode, type = fiber.type, props = fiber.memoizedProps;
        instance[internalInstanceKey] = fiber;
        instance[internalPropsKey] = props;
        switch (type) {
          case "dialog":
            listenToNonDelegatedEvent("cancel", instance);
            listenToNonDelegatedEvent("close", instance);
            break;
          case "iframe":
          case "object":
          case "embed":
            listenToNonDelegatedEvent("load", instance);
            break;
          case "video":
          case "audio":
            for (type = 0; type < mediaEventTypes.length; type++)
              listenToNonDelegatedEvent(mediaEventTypes[type], instance);
            break;
          case "source":
            listenToNonDelegatedEvent("error", instance);
            break;
          case "img":
          case "image":
          case "link":
            listenToNonDelegatedEvent("error", instance);
            listenToNonDelegatedEvent("load", instance);
            break;
          case "details":
            listenToNonDelegatedEvent("toggle", instance);
            break;
          case "input":
            listenToNonDelegatedEvent("invalid", instance);
            initInput(
              instance,
              props.value,
              props.defaultValue,
              props.checked,
              props.defaultChecked,
              props.type,
              props.name,
              true
            );
            break;
          case "select":
            listenToNonDelegatedEvent("invalid", instance);
            break;
          case "textarea":
            listenToNonDelegatedEvent("invalid", instance), initTextarea(instance, props.value, props.defaultValue, props.children);
        }
        type = props.children;
        "string" !== typeof type && "number" !== typeof type && "bigint" !== typeof type || instance.textContent === "" + type || true === props.suppressHydrationWarning || checkForUnmatchedText(instance.textContent, type) ? (null != props.popover && (listenToNonDelegatedEvent("beforetoggle", instance), listenToNonDelegatedEvent("toggle", instance)), null != props.onScroll && listenToNonDelegatedEvent("scroll", instance), null != props.onScrollEnd && listenToNonDelegatedEvent("scrollend", instance), null != props.onClick && (instance.onclick = noop$1), instance = true) : instance = false;
        instance || throwOnHydrationMismatch(fiber, true);
      }
      function popToNextHostParent(fiber) {
        for (hydrationParentFiber = fiber.return; hydrationParentFiber; )
          switch (hydrationParentFiber.tag) {
            case 5:
            case 31:
            case 13:
              rootOrSingletonContext = false;
              return;
            case 27:
            case 3:
              rootOrSingletonContext = true;
              return;
            default:
              hydrationParentFiber = hydrationParentFiber.return;
          }
      }
      function popHydrationState(fiber) {
        if (fiber !== hydrationParentFiber) return false;
        if (!isHydrating) return popToNextHostParent(fiber), isHydrating = true, false;
        var tag = fiber.tag, JSCompiler_temp;
        if (JSCompiler_temp = 3 !== tag && 27 !== tag) {
          if (JSCompiler_temp = 5 === tag)
            JSCompiler_temp = fiber.type, JSCompiler_temp = !("form" !== JSCompiler_temp && "button" !== JSCompiler_temp) || shouldSetTextContent(fiber.type, fiber.memoizedProps);
          JSCompiler_temp = !JSCompiler_temp;
        }
        JSCompiler_temp && nextHydratableInstance && throwOnHydrationMismatch(fiber);
        popToNextHostParent(fiber);
        if (13 === tag) {
          fiber = fiber.memoizedState;
          fiber = null !== fiber ? fiber.dehydrated : null;
          if (!fiber) throw Error(formatProdErrorMessage(317));
          nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
        } else if (31 === tag) {
          fiber = fiber.memoizedState;
          fiber = null !== fiber ? fiber.dehydrated : null;
          if (!fiber) throw Error(formatProdErrorMessage(317));
          nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
        } else
          27 === tag ? (tag = nextHydratableInstance, isSingletonScope(fiber.type) ? (fiber = previousHydratableOnEnteringScopedSingleton, previousHydratableOnEnteringScopedSingleton = null, nextHydratableInstance = fiber) : nextHydratableInstance = tag) : nextHydratableInstance = hydrationParentFiber ? getNextHydratable(fiber.stateNode.nextSibling) : null;
        return true;
      }
      function resetHydrationState() {
        nextHydratableInstance = hydrationParentFiber = null;
        isHydrating = false;
      }
      function upgradeHydrationErrorsToRecoverable() {
        var queuedErrors = hydrationErrors;
        null !== queuedErrors && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = queuedErrors : workInProgressRootRecoverableErrors.push.apply(
          workInProgressRootRecoverableErrors,
          queuedErrors
        ), hydrationErrors = null);
        return queuedErrors;
      }
      function queueHydrationError(error) {
        null === hydrationErrors ? hydrationErrors = [error] : hydrationErrors.push(error);
      }
      var valueCursor = createCursor(null);
      var currentlyRenderingFiber$1 = null;
      var lastContextDependency = null;
      function pushProvider(providerFiber, context, nextValue) {
        push(valueCursor, context._currentValue);
        context._currentValue = nextValue;
      }
      function popProvider(context) {
        context._currentValue = valueCursor.current;
        pop(valueCursor);
      }
      function scheduleContextWorkOnParentPath(parent, renderLanes2, propagationRoot) {
        for (; null !== parent; ) {
          var alternate = parent.alternate;
          (parent.childLanes & renderLanes2) !== renderLanes2 ? (parent.childLanes |= renderLanes2, null !== alternate && (alternate.childLanes |= renderLanes2)) : null !== alternate && (alternate.childLanes & renderLanes2) !== renderLanes2 && (alternate.childLanes |= renderLanes2);
          if (parent === propagationRoot) break;
          parent = parent.return;
        }
      }
      function propagateContextChanges(workInProgress2, contexts, renderLanes2, forcePropagateEntireTree) {
        var fiber = workInProgress2.child;
        null !== fiber && (fiber.return = workInProgress2);
        for (; null !== fiber; ) {
          var list = fiber.dependencies;
          if (null !== list) {
            var nextFiber = fiber.child;
            list = list.firstContext;
            a: for (; null !== list; ) {
              var dependency = list;
              list = fiber;
              for (var i = 0; i < contexts.length; i++)
                if (dependency.context === contexts[i]) {
                  list.lanes |= renderLanes2;
                  dependency = list.alternate;
                  null !== dependency && (dependency.lanes |= renderLanes2);
                  scheduleContextWorkOnParentPath(
                    list.return,
                    renderLanes2,
                    workInProgress2
                  );
                  forcePropagateEntireTree || (nextFiber = null);
                  break a;
                }
              list = dependency.next;
            }
          } else if (18 === fiber.tag) {
            nextFiber = fiber.return;
            if (null === nextFiber) throw Error(formatProdErrorMessage(341));
            nextFiber.lanes |= renderLanes2;
            list = nextFiber.alternate;
            null !== list && (list.lanes |= renderLanes2);
            scheduleContextWorkOnParentPath(nextFiber, renderLanes2, workInProgress2);
            nextFiber = null;
          } else nextFiber = fiber.child;
          if (null !== nextFiber) nextFiber.return = fiber;
          else
            for (nextFiber = fiber; null !== nextFiber; ) {
              if (nextFiber === workInProgress2) {
                nextFiber = null;
                break;
              }
              fiber = nextFiber.sibling;
              if (null !== fiber) {
                fiber.return = nextFiber.return;
                nextFiber = fiber;
                break;
              }
              nextFiber = nextFiber.return;
            }
          fiber = nextFiber;
        }
      }
      function propagateParentContextChanges(current, workInProgress2, renderLanes2, forcePropagateEntireTree) {
        current = null;
        for (var parent = workInProgress2, isInsidePropagationBailout = false; null !== parent; ) {
          if (!isInsidePropagationBailout) {
            if (0 !== (parent.flags & 524288)) isInsidePropagationBailout = true;
            else if (0 !== (parent.flags & 262144)) break;
          }
          if (10 === parent.tag) {
            var currentParent = parent.alternate;
            if (null === currentParent) throw Error(formatProdErrorMessage(387));
            currentParent = currentParent.memoizedProps;
            if (null !== currentParent) {
              var context = parent.type;
              objectIs(parent.pendingProps.value, currentParent.value) || (null !== current ? current.push(context) : current = [context]);
            }
          } else if (parent === hostTransitionProviderCursor.current) {
            currentParent = parent.alternate;
            if (null === currentParent) throw Error(formatProdErrorMessage(387));
            currentParent.memoizedState.memoizedState !== parent.memoizedState.memoizedState && (null !== current ? current.push(HostTransitionContext) : current = [HostTransitionContext]);
          }
          parent = parent.return;
        }
        null !== current && propagateContextChanges(
          workInProgress2,
          current,
          renderLanes2,
          forcePropagateEntireTree
        );
        workInProgress2.flags |= 262144;
      }
      function checkIfContextChanged(currentDependencies) {
        for (currentDependencies = currentDependencies.firstContext; null !== currentDependencies; ) {
          if (!objectIs(
            currentDependencies.context._currentValue,
            currentDependencies.memoizedValue
          ))
            return true;
          currentDependencies = currentDependencies.next;
        }
        return false;
      }
      function prepareToReadContext(workInProgress2) {
        currentlyRenderingFiber$1 = workInProgress2;
        lastContextDependency = null;
        workInProgress2 = workInProgress2.dependencies;
        null !== workInProgress2 && (workInProgress2.firstContext = null);
      }
      function readContext(context) {
        return readContextForConsumer(currentlyRenderingFiber$1, context);
      }
      function readContextDuringReconciliation(consumer, context) {
        null === currentlyRenderingFiber$1 && prepareToReadContext(consumer);
        return readContextForConsumer(consumer, context);
      }
      function readContextForConsumer(consumer, context) {
        var value = context._currentValue;
        context = { context, memoizedValue: value, next: null };
        if (null === lastContextDependency) {
          if (null === consumer) throw Error(formatProdErrorMessage(308));
          lastContextDependency = context;
          consumer.dependencies = { lanes: 0, firstContext: context };
          consumer.flags |= 524288;
        } else lastContextDependency = lastContextDependency.next = context;
        return value;
      }
      var AbortControllerLocal = "undefined" !== typeof AbortController ? AbortController : function() {
        var listeners5 = [], signal = this.signal = {
          aborted: false,
          addEventListener: function(type, listener) {
            listeners5.push(listener);
          }
        };
        this.abort = function() {
          signal.aborted = true;
          listeners5.forEach(function(listener) {
            return listener();
          });
        };
      };
      var scheduleCallback$2 = Scheduler.unstable_scheduleCallback;
      var NormalPriority = Scheduler.unstable_NormalPriority;
      var CacheContext = {
        $$typeof: REACT_CONTEXT_TYPE,
        Consumer: null,
        Provider: null,
        _currentValue: null,
        _currentValue2: null,
        _threadCount: 0
      };
      function createCache() {
        return {
          controller: new AbortControllerLocal(),
          data: /* @__PURE__ */ new Map(),
          refCount: 0
        };
      }
      function releaseCache(cache3) {
        cache3.refCount--;
        0 === cache3.refCount && scheduleCallback$2(NormalPriority, function() {
          cache3.controller.abort();
        });
      }
      var currentEntangledListeners = null;
      var currentEntangledPendingCount = 0;
      var currentEntangledLane = 0;
      var currentEntangledActionThenable = null;
      function entangleAsyncAction(transition, thenable) {
        if (null === currentEntangledListeners) {
          var entangledListeners = currentEntangledListeners = [];
          currentEntangledPendingCount = 0;
          currentEntangledLane = requestTransitionLane();
          currentEntangledActionThenable = {
            status: "pending",
            value: void 0,
            then: function(resolve) {
              entangledListeners.push(resolve);
            }
          };
        }
        currentEntangledPendingCount++;
        thenable.then(pingEngtangledActionScope, pingEngtangledActionScope);
        return thenable;
      }
      function pingEngtangledActionScope() {
        if (0 === --currentEntangledPendingCount && null !== currentEntangledListeners) {
          null !== currentEntangledActionThenable && (currentEntangledActionThenable.status = "fulfilled");
          var listeners5 = currentEntangledListeners;
          currentEntangledListeners = null;
          currentEntangledLane = 0;
          currentEntangledActionThenable = null;
          for (var i = 0; i < listeners5.length; i++) (0, listeners5[i])();
        }
      }
      function chainThenableValue(thenable, result) {
        var listeners5 = [], thenableWithOverride = {
          status: "pending",
          value: null,
          reason: null,
          then: function(resolve) {
            listeners5.push(resolve);
          }
        };
        thenable.then(
          function() {
            thenableWithOverride.status = "fulfilled";
            thenableWithOverride.value = result;
            for (var i = 0; i < listeners5.length; i++) (0, listeners5[i])(result);
          },
          function(error) {
            thenableWithOverride.status = "rejected";
            thenableWithOverride.reason = error;
            for (error = 0; error < listeners5.length; error++)
              (0, listeners5[error])(void 0);
          }
        );
        return thenableWithOverride;
      }
      var prevOnStartTransitionFinish = ReactSharedInternals.S;
      ReactSharedInternals.S = function(transition, returnValue) {
        globalMostRecentTransitionTime = now();
        "object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && entangleAsyncAction(transition, returnValue);
        null !== prevOnStartTransitionFinish && prevOnStartTransitionFinish(transition, returnValue);
      };
      var resumedCache = createCursor(null);
      function peekCacheFromPool() {
        var cacheResumedFromPreviousRender = resumedCache.current;
        return null !== cacheResumedFromPreviousRender ? cacheResumedFromPreviousRender : workInProgressRoot.pooledCache;
      }
      function pushTransition(offscreenWorkInProgress, prevCachePool) {
        null === prevCachePool ? push(resumedCache, resumedCache.current) : push(resumedCache, prevCachePool.pool);
      }
      function getSuspendedCache() {
        var cacheFromPool = peekCacheFromPool();
        return null === cacheFromPool ? null : { parent: CacheContext._currentValue, pool: cacheFromPool };
      }
      var SuspenseException = Error(formatProdErrorMessage(460));
      var SuspenseyCommitException = Error(formatProdErrorMessage(474));
      var SuspenseActionException = Error(formatProdErrorMessage(542));
      var noopSuspenseyCommitThenable = { then: function() {
      } };
      function isThenableResolved(thenable) {
        thenable = thenable.status;
        return "fulfilled" === thenable || "rejected" === thenable;
      }
      function trackUsedThenable(thenableState2, thenable, index2) {
        index2 = thenableState2[index2];
        void 0 === index2 ? thenableState2.push(thenable) : index2 !== thenable && (thenable.then(noop$1, noop$1), thenable = index2);
        switch (thenable.status) {
          case "fulfilled":
            return thenable.value;
          case "rejected":
            throw thenableState2 = thenable.reason, checkIfUseWrappedInAsyncCatch(thenableState2), thenableState2;
          default:
            if ("string" === typeof thenable.status) thenable.then(noop$1, noop$1);
            else {
              thenableState2 = workInProgressRoot;
              if (null !== thenableState2 && 100 < thenableState2.shellSuspendCounter)
                throw Error(formatProdErrorMessage(482));
              thenableState2 = thenable;
              thenableState2.status = "pending";
              thenableState2.then(
                function(fulfilledValue) {
                  if ("pending" === thenable.status) {
                    var fulfilledThenable = thenable;
                    fulfilledThenable.status = "fulfilled";
                    fulfilledThenable.value = fulfilledValue;
                  }
                },
                function(error) {
                  if ("pending" === thenable.status) {
                    var rejectedThenable = thenable;
                    rejectedThenable.status = "rejected";
                    rejectedThenable.reason = error;
                  }
                }
              );
            }
            switch (thenable.status) {
              case "fulfilled":
                return thenable.value;
              case "rejected":
                throw thenableState2 = thenable.reason, checkIfUseWrappedInAsyncCatch(thenableState2), thenableState2;
            }
            suspendedThenable = thenable;
            throw SuspenseException;
        }
      }
      function resolveLazy(lazyType) {
        try {
          var init = lazyType._init;
          return init(lazyType._payload);
        } catch (x) {
          if (null !== x && "object" === typeof x && "function" === typeof x.then)
            throw suspendedThenable = x, SuspenseException;
          throw x;
        }
      }
      var suspendedThenable = null;
      function getSuspendedThenable() {
        if (null === suspendedThenable) throw Error(formatProdErrorMessage(459));
        var thenable = suspendedThenable;
        suspendedThenable = null;
        return thenable;
      }
      function checkIfUseWrappedInAsyncCatch(rejectedReason) {
        if (rejectedReason === SuspenseException || rejectedReason === SuspenseActionException)
          throw Error(formatProdErrorMessage(483));
      }
      var thenableState$1 = null;
      var thenableIndexCounter$1 = 0;
      function unwrapThenable(thenable) {
        var index2 = thenableIndexCounter$1;
        thenableIndexCounter$1 += 1;
        null === thenableState$1 && (thenableState$1 = []);
        return trackUsedThenable(thenableState$1, thenable, index2);
      }
      function coerceRef(workInProgress2, element) {
        element = element.props.ref;
        workInProgress2.ref = void 0 !== element ? element : null;
      }
      function throwOnInvalidObjectTypeImpl(returnFiber, newChild) {
        if (newChild.$$typeof === REACT_LEGACY_ELEMENT_TYPE)
          throw Error(formatProdErrorMessage(525));
        returnFiber = Object.prototype.toString.call(newChild);
        throw Error(
          formatProdErrorMessage(
            31,
            "[object Object]" === returnFiber ? "object with keys {" + Object.keys(newChild).join(", ") + "}" : returnFiber
          )
        );
      }
      function createChildReconciler(shouldTrackSideEffects) {
        function deleteChild(returnFiber, childToDelete) {
          if (shouldTrackSideEffects) {
            var deletions = returnFiber.deletions;
            null === deletions ? (returnFiber.deletions = [childToDelete], returnFiber.flags |= 16) : deletions.push(childToDelete);
          }
        }
        function deleteRemainingChildren(returnFiber, currentFirstChild) {
          if (!shouldTrackSideEffects) return null;
          for (; null !== currentFirstChild; )
            deleteChild(returnFiber, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
          return null;
        }
        function mapRemainingChildren(currentFirstChild) {
          for (var existingChildren = /* @__PURE__ */ new Map(); null !== currentFirstChild; )
            null !== currentFirstChild.key ? existingChildren.set(currentFirstChild.key, currentFirstChild) : existingChildren.set(currentFirstChild.index, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
          return existingChildren;
        }
        function useFiber(fiber, pendingProps) {
          fiber = createWorkInProgress(fiber, pendingProps);
          fiber.index = 0;
          fiber.sibling = null;
          return fiber;
        }
        function placeChild(newFiber, lastPlacedIndex, newIndex) {
          newFiber.index = newIndex;
          if (!shouldTrackSideEffects)
            return newFiber.flags |= 1048576, lastPlacedIndex;
          newIndex = newFiber.alternate;
          if (null !== newIndex)
            return newIndex = newIndex.index, newIndex < lastPlacedIndex ? (newFiber.flags |= 67108866, lastPlacedIndex) : newIndex;
          newFiber.flags |= 67108866;
          return lastPlacedIndex;
        }
        function placeSingleChild(newFiber) {
          shouldTrackSideEffects && null === newFiber.alternate && (newFiber.flags |= 67108866);
          return newFiber;
        }
        function updateTextNode(returnFiber, current, textContent, lanes) {
          if (null === current || 6 !== current.tag)
            return current = createFiberFromText(textContent, returnFiber.mode, lanes), current.return = returnFiber, current;
          current = useFiber(current, textContent);
          current.return = returnFiber;
          return current;
        }
        function updateElement(returnFiber, current, element, lanes) {
          var elementType = element.type;
          if (elementType === REACT_FRAGMENT_TYPE)
            return updateFragment(
              returnFiber,
              current,
              element.props.children,
              lanes,
              element.key
            );
          if (null !== current && (current.elementType === elementType || "object" === typeof elementType && null !== elementType && elementType.$$typeof === REACT_LAZY_TYPE && resolveLazy(elementType) === current.type))
            return current = useFiber(current, element.props), coerceRef(current, element), current.return = returnFiber, current;
          current = createFiberFromTypeAndProps(
            element.type,
            element.key,
            element.props,
            null,
            returnFiber.mode,
            lanes
          );
          coerceRef(current, element);
          current.return = returnFiber;
          return current;
        }
        function updatePortal(returnFiber, current, portal, lanes) {
          if (null === current || 4 !== current.tag || current.stateNode.containerInfo !== portal.containerInfo || current.stateNode.implementation !== portal.implementation)
            return current = createFiberFromPortal(portal, returnFiber.mode, lanes), current.return = returnFiber, current;
          current = useFiber(current, portal.children || []);
          current.return = returnFiber;
          return current;
        }
        function updateFragment(returnFiber, current, fragment, lanes, key) {
          if (null === current || 7 !== current.tag)
            return current = createFiberFromFragment(
              fragment,
              returnFiber.mode,
              lanes,
              key
            ), current.return = returnFiber, current;
          current = useFiber(current, fragment);
          current.return = returnFiber;
          return current;
        }
        function createChild(returnFiber, newChild, lanes) {
          if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild)
            return newChild = createFiberFromText(
              "" + newChild,
              returnFiber.mode,
              lanes
            ), newChild.return = returnFiber, newChild;
          if ("object" === typeof newChild && null !== newChild) {
            switch (newChild.$$typeof) {
              case REACT_ELEMENT_TYPE:
                return lanes = createFiberFromTypeAndProps(
                  newChild.type,
                  newChild.key,
                  newChild.props,
                  null,
                  returnFiber.mode,
                  lanes
                ), coerceRef(lanes, newChild), lanes.return = returnFiber, lanes;
              case REACT_PORTAL_TYPE:
                return newChild = createFiberFromPortal(
                  newChild,
                  returnFiber.mode,
                  lanes
                ), newChild.return = returnFiber, newChild;
              case REACT_LAZY_TYPE:
                return newChild = resolveLazy(newChild), createChild(returnFiber, newChild, lanes);
            }
            if (isArrayImpl(newChild) || getIteratorFn(newChild))
              return newChild = createFiberFromFragment(
                newChild,
                returnFiber.mode,
                lanes,
                null
              ), newChild.return = returnFiber, newChild;
            if ("function" === typeof newChild.then)
              return createChild(returnFiber, unwrapThenable(newChild), lanes);
            if (newChild.$$typeof === REACT_CONTEXT_TYPE)
              return createChild(
                returnFiber,
                readContextDuringReconciliation(returnFiber, newChild),
                lanes
              );
            throwOnInvalidObjectTypeImpl(returnFiber, newChild);
          }
          return null;
        }
        function updateSlot(returnFiber, oldFiber, newChild, lanes) {
          var key = null !== oldFiber ? oldFiber.key : null;
          if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild)
            return null !== key ? null : updateTextNode(returnFiber, oldFiber, "" + newChild, lanes);
          if ("object" === typeof newChild && null !== newChild) {
            switch (newChild.$$typeof) {
              case REACT_ELEMENT_TYPE:
                return newChild.key === key ? updateElement(returnFiber, oldFiber, newChild, lanes) : null;
              case REACT_PORTAL_TYPE:
                return newChild.key === key ? updatePortal(returnFiber, oldFiber, newChild, lanes) : null;
              case REACT_LAZY_TYPE:
                return newChild = resolveLazy(newChild), updateSlot(returnFiber, oldFiber, newChild, lanes);
            }
            if (isArrayImpl(newChild) || getIteratorFn(newChild))
              return null !== key ? null : updateFragment(returnFiber, oldFiber, newChild, lanes, null);
            if ("function" === typeof newChild.then)
              return updateSlot(
                returnFiber,
                oldFiber,
                unwrapThenable(newChild),
                lanes
              );
            if (newChild.$$typeof === REACT_CONTEXT_TYPE)
              return updateSlot(
                returnFiber,
                oldFiber,
                readContextDuringReconciliation(returnFiber, newChild),
                lanes
              );
            throwOnInvalidObjectTypeImpl(returnFiber, newChild);
          }
          return null;
        }
        function updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes) {
          if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild)
            return existingChildren = existingChildren.get(newIdx) || null, updateTextNode(returnFiber, existingChildren, "" + newChild, lanes);
          if ("object" === typeof newChild && null !== newChild) {
            switch (newChild.$$typeof) {
              case REACT_ELEMENT_TYPE:
                return existingChildren = existingChildren.get(
                  null === newChild.key ? newIdx : newChild.key
                ) || null, updateElement(returnFiber, existingChildren, newChild, lanes);
              case REACT_PORTAL_TYPE:
                return existingChildren = existingChildren.get(
                  null === newChild.key ? newIdx : newChild.key
                ) || null, updatePortal(returnFiber, existingChildren, newChild, lanes);
              case REACT_LAZY_TYPE:
                return newChild = resolveLazy(newChild), updateFromMap(
                  existingChildren,
                  returnFiber,
                  newIdx,
                  newChild,
                  lanes
                );
            }
            if (isArrayImpl(newChild) || getIteratorFn(newChild))
              return existingChildren = existingChildren.get(newIdx) || null, updateFragment(returnFiber, existingChildren, newChild, lanes, null);
            if ("function" === typeof newChild.then)
              return updateFromMap(
                existingChildren,
                returnFiber,
                newIdx,
                unwrapThenable(newChild),
                lanes
              );
            if (newChild.$$typeof === REACT_CONTEXT_TYPE)
              return updateFromMap(
                existingChildren,
                returnFiber,
                newIdx,
                readContextDuringReconciliation(returnFiber, newChild),
                lanes
              );
            throwOnInvalidObjectTypeImpl(returnFiber, newChild);
          }
          return null;
        }
        function reconcileChildrenArray(returnFiber, currentFirstChild, newChildren, lanes) {
          for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null; null !== oldFiber && newIdx < newChildren.length; newIdx++) {
            oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
            var newFiber = updateSlot(
              returnFiber,
              oldFiber,
              newChildren[newIdx],
              lanes
            );
            if (null === newFiber) {
              null === oldFiber && (oldFiber = nextOldFiber);
              break;
            }
            shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
            currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
            null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
            previousNewFiber = newFiber;
            oldFiber = nextOldFiber;
          }
          if (newIdx === newChildren.length)
            return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
          if (null === oldFiber) {
            for (; newIdx < newChildren.length; newIdx++)
              oldFiber = createChild(returnFiber, newChildren[newIdx], lanes), null !== oldFiber && (currentFirstChild = placeChild(
                oldFiber,
                currentFirstChild,
                newIdx
              ), null === previousNewFiber ? resultingFirstChild = oldFiber : previousNewFiber.sibling = oldFiber, previousNewFiber = oldFiber);
            isHydrating && pushTreeFork(returnFiber, newIdx);
            return resultingFirstChild;
          }
          for (oldFiber = mapRemainingChildren(oldFiber); newIdx < newChildren.length; newIdx++)
            nextOldFiber = updateFromMap(
              oldFiber,
              returnFiber,
              newIdx,
              newChildren[newIdx],
              lanes
            ), null !== nextOldFiber && (shouldTrackSideEffects && null !== nextOldFiber.alternate && oldFiber.delete(
              null === nextOldFiber.key ? newIdx : nextOldFiber.key
            ), currentFirstChild = placeChild(
              nextOldFiber,
              currentFirstChild,
              newIdx
            ), null === previousNewFiber ? resultingFirstChild = nextOldFiber : previousNewFiber.sibling = nextOldFiber, previousNewFiber = nextOldFiber);
          shouldTrackSideEffects && oldFiber.forEach(function(child) {
            return deleteChild(returnFiber, child);
          });
          isHydrating && pushTreeFork(returnFiber, newIdx);
          return resultingFirstChild;
        }
        function reconcileChildrenIterator(returnFiber, currentFirstChild, newChildren, lanes) {
          if (null == newChildren) throw Error(formatProdErrorMessage(151));
          for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null, step = newChildren.next(); null !== oldFiber && !step.done; newIdx++, step = newChildren.next()) {
            oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
            var newFiber = updateSlot(returnFiber, oldFiber, step.value, lanes);
            if (null === newFiber) {
              null === oldFiber && (oldFiber = nextOldFiber);
              break;
            }
            shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
            currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
            null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
            previousNewFiber = newFiber;
            oldFiber = nextOldFiber;
          }
          if (step.done)
            return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
          if (null === oldFiber) {
            for (; !step.done; newIdx++, step = newChildren.next())
              step = createChild(returnFiber, step.value, lanes), null !== step && (currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
            isHydrating && pushTreeFork(returnFiber, newIdx);
            return resultingFirstChild;
          }
          for (oldFiber = mapRemainingChildren(oldFiber); !step.done; newIdx++, step = newChildren.next())
            step = updateFromMap(oldFiber, returnFiber, newIdx, step.value, lanes), null !== step && (shouldTrackSideEffects && null !== step.alternate && oldFiber.delete(null === step.key ? newIdx : step.key), currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
          shouldTrackSideEffects && oldFiber.forEach(function(child) {
            return deleteChild(returnFiber, child);
          });
          isHydrating && pushTreeFork(returnFiber, newIdx);
          return resultingFirstChild;
        }
        function reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes) {
          "object" === typeof newChild && null !== newChild && newChild.type === REACT_FRAGMENT_TYPE && null === newChild.key && (newChild = newChild.props.children);
          if ("object" === typeof newChild && null !== newChild) {
            switch (newChild.$$typeof) {
              case REACT_ELEMENT_TYPE:
                a: {
                  for (var key = newChild.key; null !== currentFirstChild; ) {
                    if (currentFirstChild.key === key) {
                      key = newChild.type;
                      if (key === REACT_FRAGMENT_TYPE) {
                        if (7 === currentFirstChild.tag) {
                          deleteRemainingChildren(
                            returnFiber,
                            currentFirstChild.sibling
                          );
                          lanes = useFiber(
                            currentFirstChild,
                            newChild.props.children
                          );
                          lanes.return = returnFiber;
                          returnFiber = lanes;
                          break a;
                        }
                      } else if (currentFirstChild.elementType === key || "object" === typeof key && null !== key && key.$$typeof === REACT_LAZY_TYPE && resolveLazy(key) === currentFirstChild.type) {
                        deleteRemainingChildren(
                          returnFiber,
                          currentFirstChild.sibling
                        );
                        lanes = useFiber(currentFirstChild, newChild.props);
                        coerceRef(lanes, newChild);
                        lanes.return = returnFiber;
                        returnFiber = lanes;
                        break a;
                      }
                      deleteRemainingChildren(returnFiber, currentFirstChild);
                      break;
                    } else deleteChild(returnFiber, currentFirstChild);
                    currentFirstChild = currentFirstChild.sibling;
                  }
                  newChild.type === REACT_FRAGMENT_TYPE ? (lanes = createFiberFromFragment(
                    newChild.props.children,
                    returnFiber.mode,
                    lanes,
                    newChild.key
                  ), lanes.return = returnFiber, returnFiber = lanes) : (lanes = createFiberFromTypeAndProps(
                    newChild.type,
                    newChild.key,
                    newChild.props,
                    null,
                    returnFiber.mode,
                    lanes
                  ), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes);
                }
                return placeSingleChild(returnFiber);
              case REACT_PORTAL_TYPE:
                a: {
                  for (key = newChild.key; null !== currentFirstChild; ) {
                    if (currentFirstChild.key === key)
                      if (4 === currentFirstChild.tag && currentFirstChild.stateNode.containerInfo === newChild.containerInfo && currentFirstChild.stateNode.implementation === newChild.implementation) {
                        deleteRemainingChildren(
                          returnFiber,
                          currentFirstChild.sibling
                        );
                        lanes = useFiber(currentFirstChild, newChild.children || []);
                        lanes.return = returnFiber;
                        returnFiber = lanes;
                        break a;
                      } else {
                        deleteRemainingChildren(returnFiber, currentFirstChild);
                        break;
                      }
                    else deleteChild(returnFiber, currentFirstChild);
                    currentFirstChild = currentFirstChild.sibling;
                  }
                  lanes = createFiberFromPortal(newChild, returnFiber.mode, lanes);
                  lanes.return = returnFiber;
                  returnFiber = lanes;
                }
                return placeSingleChild(returnFiber);
              case REACT_LAZY_TYPE:
                return newChild = resolveLazy(newChild), reconcileChildFibersImpl(
                  returnFiber,
                  currentFirstChild,
                  newChild,
                  lanes
                );
            }
            if (isArrayImpl(newChild))
              return reconcileChildrenArray(
                returnFiber,
                currentFirstChild,
                newChild,
                lanes
              );
            if (getIteratorFn(newChild)) {
              key = getIteratorFn(newChild);
              if ("function" !== typeof key) throw Error(formatProdErrorMessage(150));
              newChild = key.call(newChild);
              return reconcileChildrenIterator(
                returnFiber,
                currentFirstChild,
                newChild,
                lanes
              );
            }
            if ("function" === typeof newChild.then)
              return reconcileChildFibersImpl(
                returnFiber,
                currentFirstChild,
                unwrapThenable(newChild),
                lanes
              );
            if (newChild.$$typeof === REACT_CONTEXT_TYPE)
              return reconcileChildFibersImpl(
                returnFiber,
                currentFirstChild,
                readContextDuringReconciliation(returnFiber, newChild),
                lanes
              );
            throwOnInvalidObjectTypeImpl(returnFiber, newChild);
          }
          return "string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild ? (newChild = "" + newChild, null !== currentFirstChild && 6 === currentFirstChild.tag ? (deleteRemainingChildren(returnFiber, currentFirstChild.sibling), lanes = useFiber(currentFirstChild, newChild), lanes.return = returnFiber, returnFiber = lanes) : (deleteRemainingChildren(returnFiber, currentFirstChild), lanes = createFiberFromText(newChild, returnFiber.mode, lanes), lanes.return = returnFiber, returnFiber = lanes), placeSingleChild(returnFiber)) : deleteRemainingChildren(returnFiber, currentFirstChild);
        }
        return function(returnFiber, currentFirstChild, newChild, lanes) {
          try {
            thenableIndexCounter$1 = 0;
            var firstChildFiber = reconcileChildFibersImpl(
              returnFiber,
              currentFirstChild,
              newChild,
              lanes
            );
            thenableState$1 = null;
            return firstChildFiber;
          } catch (x) {
            if (x === SuspenseException || x === SuspenseActionException) throw x;
            var fiber = createFiberImplClass(29, x, null, returnFiber.mode);
            fiber.lanes = lanes;
            fiber.return = returnFiber;
            return fiber;
          } finally {
          }
        };
      }
      var reconcileChildFibers = createChildReconciler(true);
      var mountChildFibers = createChildReconciler(false);
      var hasForceUpdate = false;
      function initializeUpdateQueue(fiber) {
        fiber.updateQueue = {
          baseState: fiber.memoizedState,
          firstBaseUpdate: null,
          lastBaseUpdate: null,
          shared: { pending: null, lanes: 0, hiddenCallbacks: null },
          callbacks: null
        };
      }
      function cloneUpdateQueue(current, workInProgress2) {
        current = current.updateQueue;
        workInProgress2.updateQueue === current && (workInProgress2.updateQueue = {
          baseState: current.baseState,
          firstBaseUpdate: current.firstBaseUpdate,
          lastBaseUpdate: current.lastBaseUpdate,
          shared: current.shared,
          callbacks: null
        });
      }
      function createUpdate(lane) {
        return { lane, tag: 0, payload: null, callback: null, next: null };
      }
      function enqueueUpdate(fiber, update, lane) {
        var updateQueue = fiber.updateQueue;
        if (null === updateQueue) return null;
        updateQueue = updateQueue.shared;
        if (0 !== (executionContext & 2)) {
          var pending = updateQueue.pending;
          null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
          updateQueue.pending = update;
          update = getRootForUpdatedFiber(fiber);
          markUpdateLaneFromFiberToRoot(fiber, null, lane);
          return update;
        }
        enqueueUpdate$1(fiber, updateQueue, update, lane);
        return getRootForUpdatedFiber(fiber);
      }
      function entangleTransitions(root2, fiber, lane) {
        fiber = fiber.updateQueue;
        if (null !== fiber && (fiber = fiber.shared, 0 !== (lane & 4194048))) {
          var queueLanes = fiber.lanes;
          queueLanes &= root2.pendingLanes;
          lane |= queueLanes;
          fiber.lanes = lane;
          markRootEntangled(root2, lane);
        }
      }
      function enqueueCapturedUpdate(workInProgress2, capturedUpdate) {
        var queue = workInProgress2.updateQueue, current = workInProgress2.alternate;
        if (null !== current && (current = current.updateQueue, queue === current)) {
          var newFirst = null, newLast = null;
          queue = queue.firstBaseUpdate;
          if (null !== queue) {
            do {
              var clone = {
                lane: queue.lane,
                tag: queue.tag,
                payload: queue.payload,
                callback: null,
                next: null
              };
              null === newLast ? newFirst = newLast = clone : newLast = newLast.next = clone;
              queue = queue.next;
            } while (null !== queue);
            null === newLast ? newFirst = newLast = capturedUpdate : newLast = newLast.next = capturedUpdate;
          } else newFirst = newLast = capturedUpdate;
          queue = {
            baseState: current.baseState,
            firstBaseUpdate: newFirst,
            lastBaseUpdate: newLast,
            shared: current.shared,
            callbacks: current.callbacks
          };
          workInProgress2.updateQueue = queue;
          return;
        }
        workInProgress2 = queue.lastBaseUpdate;
        null === workInProgress2 ? queue.firstBaseUpdate = capturedUpdate : workInProgress2.next = capturedUpdate;
        queue.lastBaseUpdate = capturedUpdate;
      }
      var didReadFromEntangledAsyncAction = false;
      function suspendIfUpdateReadFromEntangledAsyncAction() {
        if (didReadFromEntangledAsyncAction) {
          var entangledActionThenable = currentEntangledActionThenable;
          if (null !== entangledActionThenable) throw entangledActionThenable;
        }
      }
      function processUpdateQueue(workInProgress$jscomp$0, props, instance$jscomp$0, renderLanes2) {
        didReadFromEntangledAsyncAction = false;
        var queue = workInProgress$jscomp$0.updateQueue;
        hasForceUpdate = false;
        var firstBaseUpdate = queue.firstBaseUpdate, lastBaseUpdate = queue.lastBaseUpdate, pendingQueue = queue.shared.pending;
        if (null !== pendingQueue) {
          queue.shared.pending = null;
          var lastPendingUpdate = pendingQueue, firstPendingUpdate = lastPendingUpdate.next;
          lastPendingUpdate.next = null;
          null === lastBaseUpdate ? firstBaseUpdate = firstPendingUpdate : lastBaseUpdate.next = firstPendingUpdate;
          lastBaseUpdate = lastPendingUpdate;
          var current = workInProgress$jscomp$0.alternate;
          null !== current && (current = current.updateQueue, pendingQueue = current.lastBaseUpdate, pendingQueue !== lastBaseUpdate && (null === pendingQueue ? current.firstBaseUpdate = firstPendingUpdate : pendingQueue.next = firstPendingUpdate, current.lastBaseUpdate = lastPendingUpdate));
        }
        if (null !== firstBaseUpdate) {
          var newState = queue.baseState;
          lastBaseUpdate = 0;
          current = firstPendingUpdate = lastPendingUpdate = null;
          pendingQueue = firstBaseUpdate;
          do {
            var updateLane = pendingQueue.lane & -536870913, isHiddenUpdate = updateLane !== pendingQueue.lane;
            if (isHiddenUpdate ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes2 & updateLane) === updateLane) {
              0 !== updateLane && updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction = true);
              null !== current && (current = current.next = {
                lane: 0,
                tag: pendingQueue.tag,
                payload: pendingQueue.payload,
                callback: null,
                next: null
              });
              a: {
                var workInProgress2 = workInProgress$jscomp$0, update = pendingQueue;
                updateLane = props;
                var instance = instance$jscomp$0;
                switch (update.tag) {
                  case 1:
                    workInProgress2 = update.payload;
                    if ("function" === typeof workInProgress2) {
                      newState = workInProgress2.call(instance, newState, updateLane);
                      break a;
                    }
                    newState = workInProgress2;
                    break a;
                  case 3:
                    workInProgress2.flags = workInProgress2.flags & -65537 | 128;
                  case 0:
                    workInProgress2 = update.payload;
                    updateLane = "function" === typeof workInProgress2 ? workInProgress2.call(instance, newState, updateLane) : workInProgress2;
                    if (null === updateLane || void 0 === updateLane) break a;
                    newState = assign({}, newState, updateLane);
                    break a;
                  case 2:
                    hasForceUpdate = true;
                }
              }
              updateLane = pendingQueue.callback;
              null !== updateLane && (workInProgress$jscomp$0.flags |= 64, isHiddenUpdate && (workInProgress$jscomp$0.flags |= 8192), isHiddenUpdate = queue.callbacks, null === isHiddenUpdate ? queue.callbacks = [updateLane] : isHiddenUpdate.push(updateLane));
            } else
              isHiddenUpdate = {
                lane: updateLane,
                tag: pendingQueue.tag,
                payload: pendingQueue.payload,
                callback: pendingQueue.callback,
                next: null
              }, null === current ? (firstPendingUpdate = current = isHiddenUpdate, lastPendingUpdate = newState) : current = current.next = isHiddenUpdate, lastBaseUpdate |= updateLane;
            pendingQueue = pendingQueue.next;
            if (null === pendingQueue)
              if (pendingQueue = queue.shared.pending, null === pendingQueue)
                break;
              else
                isHiddenUpdate = pendingQueue, pendingQueue = isHiddenUpdate.next, isHiddenUpdate.next = null, queue.lastBaseUpdate = isHiddenUpdate, queue.shared.pending = null;
          } while (1);
          null === current && (lastPendingUpdate = newState);
          queue.baseState = lastPendingUpdate;
          queue.firstBaseUpdate = firstPendingUpdate;
          queue.lastBaseUpdate = current;
          null === firstBaseUpdate && (queue.shared.lanes = 0);
          workInProgressRootSkippedLanes |= lastBaseUpdate;
          workInProgress$jscomp$0.lanes = lastBaseUpdate;
          workInProgress$jscomp$0.memoizedState = newState;
        }
      }
      function callCallback(callback, context) {
        if ("function" !== typeof callback)
          throw Error(formatProdErrorMessage(191, callback));
        callback.call(context);
      }
      function commitCallbacks(updateQueue, context) {
        var callbacks = updateQueue.callbacks;
        if (null !== callbacks)
          for (updateQueue.callbacks = null, updateQueue = 0; updateQueue < callbacks.length; updateQueue++)
            callCallback(callbacks[updateQueue], context);
      }
      var currentTreeHiddenStackCursor = createCursor(null);
      var prevEntangledRenderLanesCursor = createCursor(0);
      function pushHiddenContext(fiber, context) {
        fiber = entangledRenderLanes;
        push(prevEntangledRenderLanesCursor, fiber);
        push(currentTreeHiddenStackCursor, context);
        entangledRenderLanes = fiber | context.baseLanes;
      }
      function reuseHiddenContextOnStack() {
        push(prevEntangledRenderLanesCursor, entangledRenderLanes);
        push(currentTreeHiddenStackCursor, currentTreeHiddenStackCursor.current);
      }
      function popHiddenContext() {
        entangledRenderLanes = prevEntangledRenderLanesCursor.current;
        pop(currentTreeHiddenStackCursor);
        pop(prevEntangledRenderLanesCursor);
      }
      var suspenseHandlerStackCursor = createCursor(null);
      var shellBoundary = null;
      function pushPrimaryTreeSuspenseHandler(handler) {
        var current = handler.alternate;
        push(suspenseStackCursor, suspenseStackCursor.current & 1);
        push(suspenseHandlerStackCursor, handler);
        null === shellBoundary && (null === current || null !== currentTreeHiddenStackCursor.current ? shellBoundary = handler : null !== current.memoizedState && (shellBoundary = handler));
      }
      function pushDehydratedActivitySuspenseHandler(fiber) {
        push(suspenseStackCursor, suspenseStackCursor.current);
        push(suspenseHandlerStackCursor, fiber);
        null === shellBoundary && (shellBoundary = fiber);
      }
      function pushOffscreenSuspenseHandler(fiber) {
        22 === fiber.tag ? (push(suspenseStackCursor, suspenseStackCursor.current), push(suspenseHandlerStackCursor, fiber), null === shellBoundary && (shellBoundary = fiber)) : reuseSuspenseHandlerOnStack(fiber);
      }
      function reuseSuspenseHandlerOnStack() {
        push(suspenseStackCursor, suspenseStackCursor.current);
        push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
      }
      function popSuspenseHandler(fiber) {
        pop(suspenseHandlerStackCursor);
        shellBoundary === fiber && (shellBoundary = null);
        pop(suspenseStackCursor);
      }
      var suspenseStackCursor = createCursor(0);
      function findFirstSuspended(row) {
        for (var node = row; null !== node; ) {
          if (13 === node.tag) {
            var state2 = node.memoizedState;
            if (null !== state2 && (state2 = state2.dehydrated, null === state2 || isSuspenseInstancePending(state2) || isSuspenseInstanceFallback(state2)))
              return node;
          } else if (19 === node.tag && ("forwards" === node.memoizedProps.revealOrder || "backwards" === node.memoizedProps.revealOrder || "unstable_legacy-backwards" === node.memoizedProps.revealOrder || "together" === node.memoizedProps.revealOrder)) {
            if (0 !== (node.flags & 128)) return node;
          } else if (null !== node.child) {
            node.child.return = node;
            node = node.child;
            continue;
          }
          if (node === row) break;
          for (; null === node.sibling; ) {
            if (null === node.return || node.return === row) return null;
            node = node.return;
          }
          node.sibling.return = node.return;
          node = node.sibling;
        }
        return null;
      }
      var renderLanes = 0;
      var currentlyRenderingFiber = null;
      var currentHook = null;
      var workInProgressHook = null;
      var didScheduleRenderPhaseUpdate = false;
      var didScheduleRenderPhaseUpdateDuringThisPass = false;
      var shouldDoubleInvokeUserFnsInHooksDEV = false;
      var localIdCounter = 0;
      var thenableIndexCounter = 0;
      var thenableState = null;
      var globalClientIdCounter = 0;
      function throwInvalidHookError() {
        throw Error(formatProdErrorMessage(321));
      }
      function areHookInputsEqual(nextDeps, prevDeps) {
        if (null === prevDeps) return false;
        for (var i = 0; i < prevDeps.length && i < nextDeps.length; i++)
          if (!objectIs(nextDeps[i], prevDeps[i])) return false;
        return true;
      }
      function renderWithHooks(current, workInProgress2, Component, props, secondArg, nextRenderLanes) {
        renderLanes = nextRenderLanes;
        currentlyRenderingFiber = workInProgress2;
        workInProgress2.memoizedState = null;
        workInProgress2.updateQueue = null;
        workInProgress2.lanes = 0;
        ReactSharedInternals.H = null === current || null === current.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate;
        shouldDoubleInvokeUserFnsInHooksDEV = false;
        nextRenderLanes = Component(props, secondArg);
        shouldDoubleInvokeUserFnsInHooksDEV = false;
        didScheduleRenderPhaseUpdateDuringThisPass && (nextRenderLanes = renderWithHooksAgain(
          workInProgress2,
          Component,
          props,
          secondArg
        ));
        finishRenderingHooks(current);
        return nextRenderLanes;
      }
      function finishRenderingHooks(current) {
        ReactSharedInternals.H = ContextOnlyDispatcher;
        var didRenderTooFewHooks = null !== currentHook && null !== currentHook.next;
        renderLanes = 0;
        workInProgressHook = currentHook = currentlyRenderingFiber = null;
        didScheduleRenderPhaseUpdate = false;
        thenableIndexCounter = 0;
        thenableState = null;
        if (didRenderTooFewHooks) throw Error(formatProdErrorMessage(300));
        null === current || didReceiveUpdate || (current = current.dependencies, null !== current && checkIfContextChanged(current) && (didReceiveUpdate = true));
      }
      function renderWithHooksAgain(workInProgress2, Component, props, secondArg) {
        currentlyRenderingFiber = workInProgress2;
        var numberOfReRenders = 0;
        do {
          didScheduleRenderPhaseUpdateDuringThisPass && (thenableState = null);
          thenableIndexCounter = 0;
          didScheduleRenderPhaseUpdateDuringThisPass = false;
          if (25 <= numberOfReRenders) throw Error(formatProdErrorMessage(301));
          numberOfReRenders += 1;
          workInProgressHook = currentHook = null;
          if (null != workInProgress2.updateQueue) {
            var children = workInProgress2.updateQueue;
            children.lastEffect = null;
            children.events = null;
            children.stores = null;
            null != children.memoCache && (children.memoCache.index = 0);
          }
          ReactSharedInternals.H = HooksDispatcherOnRerender;
          children = Component(props, secondArg);
        } while (didScheduleRenderPhaseUpdateDuringThisPass);
        return children;
      }
      function TransitionAwareHostComponent() {
        var dispatcher = ReactSharedInternals.H, maybeThenable = dispatcher.useState()[0];
        maybeThenable = "function" === typeof maybeThenable.then ? useThenable(maybeThenable) : maybeThenable;
        dispatcher = dispatcher.useState()[0];
        (null !== currentHook ? currentHook.memoizedState : null) !== dispatcher && (currentlyRenderingFiber.flags |= 1024);
        return maybeThenable;
      }
      function checkDidRenderIdHook() {
        var didRenderIdHook = 0 !== localIdCounter;
        localIdCounter = 0;
        return didRenderIdHook;
      }
      function bailoutHooks(current, workInProgress2, lanes) {
        workInProgress2.updateQueue = current.updateQueue;
        workInProgress2.flags &= -2053;
        current.lanes &= ~lanes;
      }
      function resetHooksOnUnwind(workInProgress2) {
        if (didScheduleRenderPhaseUpdate) {
          for (workInProgress2 = workInProgress2.memoizedState; null !== workInProgress2; ) {
            var queue = workInProgress2.queue;
            null !== queue && (queue.pending = null);
            workInProgress2 = workInProgress2.next;
          }
          didScheduleRenderPhaseUpdate = false;
        }
        renderLanes = 0;
        workInProgressHook = currentHook = currentlyRenderingFiber = null;
        didScheduleRenderPhaseUpdateDuringThisPass = false;
        thenableIndexCounter = localIdCounter = 0;
        thenableState = null;
      }
      function mountWorkInProgressHook() {
        var hook = {
          memoizedState: null,
          baseState: null,
          baseQueue: null,
          queue: null,
          next: null
        };
        null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = hook : workInProgressHook = workInProgressHook.next = hook;
        return workInProgressHook;
      }
      function updateWorkInProgressHook() {
        if (null === currentHook) {
          var nextCurrentHook = currentlyRenderingFiber.alternate;
          nextCurrentHook = null !== nextCurrentHook ? nextCurrentHook.memoizedState : null;
        } else nextCurrentHook = currentHook.next;
        var nextWorkInProgressHook = null === workInProgressHook ? currentlyRenderingFiber.memoizedState : workInProgressHook.next;
        if (null !== nextWorkInProgressHook)
          workInProgressHook = nextWorkInProgressHook, currentHook = nextCurrentHook;
        else {
          if (null === nextCurrentHook) {
            if (null === currentlyRenderingFiber.alternate)
              throw Error(formatProdErrorMessage(467));
            throw Error(formatProdErrorMessage(310));
          }
          currentHook = nextCurrentHook;
          nextCurrentHook = {
            memoizedState: currentHook.memoizedState,
            baseState: currentHook.baseState,
            baseQueue: currentHook.baseQueue,
            queue: currentHook.queue,
            next: null
          };
          null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = nextCurrentHook : workInProgressHook = workInProgressHook.next = nextCurrentHook;
        }
        return workInProgressHook;
      }
      function createFunctionComponentUpdateQueue() {
        return { lastEffect: null, events: null, stores: null, memoCache: null };
      }
      function useThenable(thenable) {
        var index2 = thenableIndexCounter;
        thenableIndexCounter += 1;
        null === thenableState && (thenableState = []);
        thenable = trackUsedThenable(thenableState, thenable, index2);
        index2 = currentlyRenderingFiber;
        null === (null === workInProgressHook ? index2.memoizedState : workInProgressHook.next) && (index2 = index2.alternate, ReactSharedInternals.H = null === index2 || null === index2.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate);
        return thenable;
      }
      function use(usable) {
        if (null !== usable && "object" === typeof usable) {
          if ("function" === typeof usable.then) return useThenable(usable);
          if (usable.$$typeof === REACT_CONTEXT_TYPE) return readContext(usable);
        }
        throw Error(formatProdErrorMessage(438, String(usable)));
      }
      function useMemoCache(size) {
        var memoCache = null, updateQueue = currentlyRenderingFiber.updateQueue;
        null !== updateQueue && (memoCache = updateQueue.memoCache);
        if (null == memoCache) {
          var current = currentlyRenderingFiber.alternate;
          null !== current && (current = current.updateQueue, null !== current && (current = current.memoCache, null != current && (memoCache = {
            data: current.data.map(function(array) {
              return array.slice();
            }),
            index: 0
          })));
        }
        null == memoCache && (memoCache = { data: [], index: 0 });
        null === updateQueue && (updateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = updateQueue);
        updateQueue.memoCache = memoCache;
        updateQueue = memoCache.data[memoCache.index];
        if (void 0 === updateQueue)
          for (updateQueue = memoCache.data[memoCache.index] = Array(size), current = 0; current < size; current++)
            updateQueue[current] = REACT_MEMO_CACHE_SENTINEL;
        memoCache.index++;
        return updateQueue;
      }
      function basicStateReducer(state2, action) {
        return "function" === typeof action ? action(state2) : action;
      }
      function updateReducer(reducer) {
        var hook = updateWorkInProgressHook();
        return updateReducerImpl(hook, currentHook, reducer);
      }
      function updateReducerImpl(hook, current, reducer) {
        var queue = hook.queue;
        if (null === queue) throw Error(formatProdErrorMessage(311));
        queue.lastRenderedReducer = reducer;
        var baseQueue = hook.baseQueue, pendingQueue = queue.pending;
        if (null !== pendingQueue) {
          if (null !== baseQueue) {
            var baseFirst = baseQueue.next;
            baseQueue.next = pendingQueue.next;
            pendingQueue.next = baseFirst;
          }
          current.baseQueue = baseQueue = pendingQueue;
          queue.pending = null;
        }
        pendingQueue = hook.baseState;
        if (null === baseQueue) hook.memoizedState = pendingQueue;
        else {
          current = baseQueue.next;
          var newBaseQueueFirst = baseFirst = null, newBaseQueueLast = null, update = current, didReadFromEntangledAsyncAction$60 = false;
          do {
            var updateLane = update.lane & -536870913;
            if (updateLane !== update.lane ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
              var revertLane = update.revertLane;
              if (0 === revertLane)
                null !== newBaseQueueLast && (newBaseQueueLast = newBaseQueueLast.next = {
                  lane: 0,
                  revertLane: 0,
                  gesture: null,
                  action: update.action,
                  hasEagerState: update.hasEagerState,
                  eagerState: update.eagerState,
                  next: null
                }), updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction$60 = true);
              else if ((renderLanes & revertLane) === revertLane) {
                update = update.next;
                revertLane === currentEntangledLane && (didReadFromEntangledAsyncAction$60 = true);
                continue;
              } else
                updateLane = {
                  lane: 0,
                  revertLane: update.revertLane,
                  gesture: null,
                  action: update.action,
                  hasEagerState: update.hasEagerState,
                  eagerState: update.eagerState,
                  next: null
                }, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = updateLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = updateLane, currentlyRenderingFiber.lanes |= revertLane, workInProgressRootSkippedLanes |= revertLane;
              updateLane = update.action;
              shouldDoubleInvokeUserFnsInHooksDEV && reducer(pendingQueue, updateLane);
              pendingQueue = update.hasEagerState ? update.eagerState : reducer(pendingQueue, updateLane);
            } else
              revertLane = {
                lane: updateLane,
                revertLane: update.revertLane,
                gesture: update.gesture,
                action: update.action,
                hasEagerState: update.hasEagerState,
                eagerState: update.eagerState,
                next: null
              }, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = revertLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = revertLane, currentlyRenderingFiber.lanes |= updateLane, workInProgressRootSkippedLanes |= updateLane;
            update = update.next;
          } while (null !== update && update !== current);
          null === newBaseQueueLast ? baseFirst = pendingQueue : newBaseQueueLast.next = newBaseQueueFirst;
          if (!objectIs(pendingQueue, hook.memoizedState) && (didReceiveUpdate = true, didReadFromEntangledAsyncAction$60 && (reducer = currentEntangledActionThenable, null !== reducer)))
            throw reducer;
          hook.memoizedState = pendingQueue;
          hook.baseState = baseFirst;
          hook.baseQueue = newBaseQueueLast;
          queue.lastRenderedState = pendingQueue;
        }
        null === baseQueue && (queue.lanes = 0);
        return [hook.memoizedState, queue.dispatch];
      }
      function rerenderReducer(reducer) {
        var hook = updateWorkInProgressHook(), queue = hook.queue;
        if (null === queue) throw Error(formatProdErrorMessage(311));
        queue.lastRenderedReducer = reducer;
        var dispatch = queue.dispatch, lastRenderPhaseUpdate = queue.pending, newState = hook.memoizedState;
        if (null !== lastRenderPhaseUpdate) {
          queue.pending = null;
          var update = lastRenderPhaseUpdate = lastRenderPhaseUpdate.next;
          do
            newState = reducer(newState, update.action), update = update.next;
          while (update !== lastRenderPhaseUpdate);
          objectIs(newState, hook.memoizedState) || (didReceiveUpdate = true);
          hook.memoizedState = newState;
          null === hook.baseQueue && (hook.baseState = newState);
          queue.lastRenderedState = newState;
        }
        return [newState, dispatch];
      }
      function updateSyncExternalStore(subscribe2, getSnapshot, getServerSnapshot) {
        var fiber = currentlyRenderingFiber, hook = updateWorkInProgressHook(), isHydrating$jscomp$0 = isHydrating;
        if (isHydrating$jscomp$0) {
          if (void 0 === getServerSnapshot) throw Error(formatProdErrorMessage(407));
          getServerSnapshot = getServerSnapshot();
        } else getServerSnapshot = getSnapshot();
        var snapshotChanged = !objectIs(
          (currentHook || hook).memoizedState,
          getServerSnapshot
        );
        snapshotChanged && (hook.memoizedState = getServerSnapshot, didReceiveUpdate = true);
        hook = hook.queue;
        updateEffect2(subscribeToStore.bind(null, fiber, hook, subscribe2), [
          subscribe2
        ]);
        if (hook.getSnapshot !== getSnapshot || snapshotChanged || null !== workInProgressHook && workInProgressHook.memoizedState.tag & 1) {
          fiber.flags |= 2048;
          pushSimpleEffect(
            9,
            { destroy: void 0 },
            updateStoreInstance.bind(
              null,
              fiber,
              hook,
              getServerSnapshot,
              getSnapshot
            ),
            null
          );
          if (null === workInProgressRoot) throw Error(formatProdErrorMessage(349));
          isHydrating$jscomp$0 || 0 !== (renderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
        }
        return getServerSnapshot;
      }
      function pushStoreConsistencyCheck(fiber, getSnapshot, renderedSnapshot) {
        fiber.flags |= 16384;
        fiber = { getSnapshot, value: renderedSnapshot };
        getSnapshot = currentlyRenderingFiber.updateQueue;
        null === getSnapshot ? (getSnapshot = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = getSnapshot, getSnapshot.stores = [fiber]) : (renderedSnapshot = getSnapshot.stores, null === renderedSnapshot ? getSnapshot.stores = [fiber] : renderedSnapshot.push(fiber));
      }
      function updateStoreInstance(fiber, inst, nextSnapshot, getSnapshot) {
        inst.value = nextSnapshot;
        inst.getSnapshot = getSnapshot;
        checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
      }
      function subscribeToStore(fiber, inst, subscribe2) {
        return subscribe2(function() {
          checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
        });
      }
      function checkIfSnapshotChanged(inst) {
        var latestGetSnapshot = inst.getSnapshot;
        inst = inst.value;
        try {
          var nextValue = latestGetSnapshot();
          return !objectIs(inst, nextValue);
        } catch (error) {
          return true;
        }
      }
      function forceStoreRerender(fiber) {
        var root2 = enqueueConcurrentRenderForLane(fiber, 2);
        null !== root2 && scheduleUpdateOnFiber(root2, fiber, 2);
      }
      function mountStateImpl(initialState) {
        var hook = mountWorkInProgressHook();
        if ("function" === typeof initialState) {
          var initialStateInitializer = initialState;
          initialState = initialStateInitializer();
          if (shouldDoubleInvokeUserFnsInHooksDEV) {
            setIsStrictModeForDevtools(true);
            try {
              initialStateInitializer();
            } finally {
              setIsStrictModeForDevtools(false);
            }
          }
        }
        hook.memoizedState = hook.baseState = initialState;
        hook.queue = {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: basicStateReducer,
          lastRenderedState: initialState
        };
        return hook;
      }
      function updateOptimisticImpl(hook, current, passthrough, reducer) {
        hook.baseState = passthrough;
        return updateReducerImpl(
          hook,
          currentHook,
          "function" === typeof reducer ? reducer : basicStateReducer
        );
      }
      function dispatchActionState(fiber, actionQueue, setPendingState, setState2, payload) {
        if (isRenderPhaseUpdate(fiber)) throw Error(formatProdErrorMessage(485));
        fiber = actionQueue.action;
        if (null !== fiber) {
          var actionNode = {
            payload,
            action: fiber,
            next: null,
            isTransition: true,
            status: "pending",
            value: null,
            reason: null,
            listeners: [],
            then: function(listener) {
              actionNode.listeners.push(listener);
            }
          };
          null !== ReactSharedInternals.T ? setPendingState(true) : actionNode.isTransition = false;
          setState2(actionNode);
          setPendingState = actionQueue.pending;
          null === setPendingState ? (actionNode.next = actionQueue.pending = actionNode, runActionStateAction(actionQueue, actionNode)) : (actionNode.next = setPendingState.next, actionQueue.pending = setPendingState.next = actionNode);
        }
      }
      function runActionStateAction(actionQueue, node) {
        var action = node.action, payload = node.payload, prevState = actionQueue.state;
        if (node.isTransition) {
          var prevTransition = ReactSharedInternals.T, currentTransition = {};
          ReactSharedInternals.T = currentTransition;
          try {
            var returnValue = action(prevState, payload), onStartTransitionFinish = ReactSharedInternals.S;
            null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
            handleActionReturnValue(actionQueue, node, returnValue);
          } catch (error) {
            onActionError(actionQueue, node, error);
          } finally {
            null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
          }
        } else
          try {
            prevTransition = action(prevState, payload), handleActionReturnValue(actionQueue, node, prevTransition);
          } catch (error$66) {
            onActionError(actionQueue, node, error$66);
          }
      }
      function handleActionReturnValue(actionQueue, node, returnValue) {
        null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then ? returnValue.then(
          function(nextState) {
            onActionSuccess(actionQueue, node, nextState);
          },
          function(error) {
            return onActionError(actionQueue, node, error);
          }
        ) : onActionSuccess(actionQueue, node, returnValue);
      }
      function onActionSuccess(actionQueue, actionNode, nextState) {
        actionNode.status = "fulfilled";
        actionNode.value = nextState;
        notifyActionListeners(actionNode);
        actionQueue.state = nextState;
        actionNode = actionQueue.pending;
        null !== actionNode && (nextState = actionNode.next, nextState === actionNode ? actionQueue.pending = null : (nextState = nextState.next, actionNode.next = nextState, runActionStateAction(actionQueue, nextState)));
      }
      function onActionError(actionQueue, actionNode, error) {
        var last = actionQueue.pending;
        actionQueue.pending = null;
        if (null !== last) {
          last = last.next;
          do
            actionNode.status = "rejected", actionNode.reason = error, notifyActionListeners(actionNode), actionNode = actionNode.next;
          while (actionNode !== last);
        }
        actionQueue.action = null;
      }
      function notifyActionListeners(actionNode) {
        actionNode = actionNode.listeners;
        for (var i = 0; i < actionNode.length; i++) (0, actionNode[i])();
      }
      function actionStateReducer(oldState, newState) {
        return newState;
      }
      function mountActionState(action, initialStateProp) {
        if (isHydrating) {
          var ssrFormState = workInProgressRoot.formState;
          if (null !== ssrFormState) {
            a: {
              var JSCompiler_inline_result = currentlyRenderingFiber;
              if (isHydrating) {
                if (nextHydratableInstance) {
                  b: {
                    var JSCompiler_inline_result$jscomp$0 = nextHydratableInstance;
                    for (var inRootOrSingleton = rootOrSingletonContext; 8 !== JSCompiler_inline_result$jscomp$0.nodeType; ) {
                      if (!inRootOrSingleton) {
                        JSCompiler_inline_result$jscomp$0 = null;
                        break b;
                      }
                      JSCompiler_inline_result$jscomp$0 = getNextHydratable(
                        JSCompiler_inline_result$jscomp$0.nextSibling
                      );
                      if (null === JSCompiler_inline_result$jscomp$0) {
                        JSCompiler_inline_result$jscomp$0 = null;
                        break b;
                      }
                    }
                    inRootOrSingleton = JSCompiler_inline_result$jscomp$0.data;
                    JSCompiler_inline_result$jscomp$0 = "F!" === inRootOrSingleton || "F" === inRootOrSingleton ? JSCompiler_inline_result$jscomp$0 : null;
                  }
                  if (JSCompiler_inline_result$jscomp$0) {
                    nextHydratableInstance = getNextHydratable(
                      JSCompiler_inline_result$jscomp$0.nextSibling
                    );
                    JSCompiler_inline_result = "F!" === JSCompiler_inline_result$jscomp$0.data;
                    break a;
                  }
                }
                throwOnHydrationMismatch(JSCompiler_inline_result);
              }
              JSCompiler_inline_result = false;
            }
            JSCompiler_inline_result && (initialStateProp = ssrFormState[0]);
          }
        }
        ssrFormState = mountWorkInProgressHook();
        ssrFormState.memoizedState = ssrFormState.baseState = initialStateProp;
        JSCompiler_inline_result = {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: actionStateReducer,
          lastRenderedState: initialStateProp
        };
        ssrFormState.queue = JSCompiler_inline_result;
        ssrFormState = dispatchSetState.bind(
          null,
          currentlyRenderingFiber,
          JSCompiler_inline_result
        );
        JSCompiler_inline_result.dispatch = ssrFormState;
        JSCompiler_inline_result = mountStateImpl(false);
        inRootOrSingleton = dispatchOptimisticSetState.bind(
          null,
          currentlyRenderingFiber,
          false,
          JSCompiler_inline_result.queue
        );
        JSCompiler_inline_result = mountWorkInProgressHook();
        JSCompiler_inline_result$jscomp$0 = {
          state: initialStateProp,
          dispatch: null,
          action,
          pending: null
        };
        JSCompiler_inline_result.queue = JSCompiler_inline_result$jscomp$0;
        ssrFormState = dispatchActionState.bind(
          null,
          currentlyRenderingFiber,
          JSCompiler_inline_result$jscomp$0,
          inRootOrSingleton,
          ssrFormState
        );
        JSCompiler_inline_result$jscomp$0.dispatch = ssrFormState;
        JSCompiler_inline_result.memoizedState = action;
        return [initialStateProp, ssrFormState, false];
      }
      function updateActionState(action) {
        var stateHook = updateWorkInProgressHook();
        return updateActionStateImpl(stateHook, currentHook, action);
      }
      function updateActionStateImpl(stateHook, currentStateHook, action) {
        currentStateHook = updateReducerImpl(
          stateHook,
          currentStateHook,
          actionStateReducer
        )[0];
        stateHook = updateReducer(basicStateReducer)[0];
        if ("object" === typeof currentStateHook && null !== currentStateHook && "function" === typeof currentStateHook.then)
          try {
            var state2 = useThenable(currentStateHook);
          } catch (x) {
            if (x === SuspenseException) throw SuspenseActionException;
            throw x;
          }
        else state2 = currentStateHook;
        currentStateHook = updateWorkInProgressHook();
        var actionQueue = currentStateHook.queue, dispatch = actionQueue.dispatch;
        action !== currentStateHook.memoizedState && (currentlyRenderingFiber.flags |= 2048, pushSimpleEffect(
          9,
          { destroy: void 0 },
          actionStateActionEffect.bind(null, actionQueue, action),
          null
        ));
        return [state2, dispatch, stateHook];
      }
      function actionStateActionEffect(actionQueue, action) {
        actionQueue.action = action;
      }
      function rerenderActionState(action) {
        var stateHook = updateWorkInProgressHook(), currentStateHook = currentHook;
        if (null !== currentStateHook)
          return updateActionStateImpl(stateHook, currentStateHook, action);
        updateWorkInProgressHook();
        stateHook = stateHook.memoizedState;
        currentStateHook = updateWorkInProgressHook();
        var dispatch = currentStateHook.queue.dispatch;
        currentStateHook.memoizedState = action;
        return [stateHook, dispatch, false];
      }
      function pushSimpleEffect(tag, inst, create, deps) {
        tag = { tag, create, deps, inst, next: null };
        inst = currentlyRenderingFiber.updateQueue;
        null === inst && (inst = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = inst);
        create = inst.lastEffect;
        null === create ? inst.lastEffect = tag.next = tag : (deps = create.next, create.next = tag, tag.next = deps, inst.lastEffect = tag);
        return tag;
      }
      function updateRef() {
        return updateWorkInProgressHook().memoizedState;
      }
      function mountEffectImpl(fiberFlags, hookFlags, create, deps) {
        var hook = mountWorkInProgressHook();
        currentlyRenderingFiber.flags |= fiberFlags;
        hook.memoizedState = pushSimpleEffect(
          1 | hookFlags,
          { destroy: void 0 },
          create,
          void 0 === deps ? null : deps
        );
      }
      function updateEffectImpl(fiberFlags, hookFlags, create, deps) {
        var hook = updateWorkInProgressHook();
        deps = void 0 === deps ? null : deps;
        var inst = hook.memoizedState.inst;
        null !== currentHook && null !== deps && areHookInputsEqual(deps, currentHook.memoizedState.deps) ? hook.memoizedState = pushSimpleEffect(hookFlags, inst, create, deps) : (currentlyRenderingFiber.flags |= fiberFlags, hook.memoizedState = pushSimpleEffect(
          1 | hookFlags,
          inst,
          create,
          deps
        ));
      }
      function mountEffect(create, deps) {
        mountEffectImpl(8390656, 8, create, deps);
      }
      function updateEffect2(create, deps) {
        updateEffectImpl(2048, 8, create, deps);
      }
      function useEffectEventImpl(payload) {
        currentlyRenderingFiber.flags |= 4;
        var componentUpdateQueue = currentlyRenderingFiber.updateQueue;
        if (null === componentUpdateQueue)
          componentUpdateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = componentUpdateQueue, componentUpdateQueue.events = [payload];
        else {
          var events = componentUpdateQueue.events;
          null === events ? componentUpdateQueue.events = [payload] : events.push(payload);
        }
      }
      function updateEvent(callback) {
        var ref = updateWorkInProgressHook().memoizedState;
        useEffectEventImpl({ ref, nextImpl: callback });
        return function() {
          if (0 !== (executionContext & 2)) throw Error(formatProdErrorMessage(440));
          return ref.impl.apply(void 0, arguments);
        };
      }
      function updateInsertionEffect(create, deps) {
        return updateEffectImpl(4, 2, create, deps);
      }
      function updateLayoutEffect(create, deps) {
        return updateEffectImpl(4, 4, create, deps);
      }
      function imperativeHandleEffect(create, ref) {
        if ("function" === typeof ref) {
          create = create();
          var refCleanup = ref(create);
          return function() {
            "function" === typeof refCleanup ? refCleanup() : ref(null);
          };
        }
        if (null !== ref && void 0 !== ref)
          return create = create(), ref.current = create, function() {
            ref.current = null;
          };
      }
      function updateImperativeHandle(ref, create, deps) {
        deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
        updateEffectImpl(4, 4, imperativeHandleEffect.bind(null, create, ref), deps);
      }
      function mountDebugValue() {
      }
      function updateCallback(callback, deps) {
        var hook = updateWorkInProgressHook();
        deps = void 0 === deps ? null : deps;
        var prevState = hook.memoizedState;
        if (null !== deps && areHookInputsEqual(deps, prevState[1]))
          return prevState[0];
        hook.memoizedState = [callback, deps];
        return callback;
      }
      function updateMemo(nextCreate, deps) {
        var hook = updateWorkInProgressHook();
        deps = void 0 === deps ? null : deps;
        var prevState = hook.memoizedState;
        if (null !== deps && areHookInputsEqual(deps, prevState[1]))
          return prevState[0];
        prevState = nextCreate();
        if (shouldDoubleInvokeUserFnsInHooksDEV) {
          setIsStrictModeForDevtools(true);
          try {
            nextCreate();
          } finally {
            setIsStrictModeForDevtools(false);
          }
        }
        hook.memoizedState = [prevState, deps];
        return prevState;
      }
      function mountDeferredValueImpl(hook, value, initialValue) {
        if (void 0 === initialValue || 0 !== (renderLanes & 1073741824) && 0 === (workInProgressRootRenderLanes & 261930))
          return hook.memoizedState = value;
        hook.memoizedState = initialValue;
        hook = requestDeferredLane();
        currentlyRenderingFiber.lanes |= hook;
        workInProgressRootSkippedLanes |= hook;
        return initialValue;
      }
      function updateDeferredValueImpl(hook, prevValue, value, initialValue) {
        if (objectIs(value, prevValue)) return value;
        if (null !== currentTreeHiddenStackCursor.current)
          return hook = mountDeferredValueImpl(hook, value, initialValue), objectIs(hook, prevValue) || (didReceiveUpdate = true), hook;
        if (0 === (renderLanes & 42) || 0 !== (renderLanes & 1073741824) && 0 === (workInProgressRootRenderLanes & 261930))
          return didReceiveUpdate = true, hook.memoizedState = value;
        hook = requestDeferredLane();
        currentlyRenderingFiber.lanes |= hook;
        workInProgressRootSkippedLanes |= hook;
        return prevValue;
      }
      function startTransition(fiber, queue, pendingState, finishedState, callback) {
        var previousPriority = ReactDOMSharedInternals.p;
        ReactDOMSharedInternals.p = 0 !== previousPriority && 8 > previousPriority ? previousPriority : 8;
        var prevTransition = ReactSharedInternals.T, currentTransition = {};
        ReactSharedInternals.T = currentTransition;
        dispatchOptimisticSetState(fiber, false, queue, pendingState);
        try {
          var returnValue = callback(), onStartTransitionFinish = ReactSharedInternals.S;
          null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
          if (null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then) {
            var thenableForFinishedState = chainThenableValue(
              returnValue,
              finishedState
            );
            dispatchSetStateInternal(
              fiber,
              queue,
              thenableForFinishedState,
              requestUpdateLane(fiber)
            );
          } else
            dispatchSetStateInternal(
              fiber,
              queue,
              finishedState,
              requestUpdateLane(fiber)
            );
        } catch (error) {
          dispatchSetStateInternal(
            fiber,
            queue,
            { then: function() {
            }, status: "rejected", reason: error },
            requestUpdateLane()
          );
        } finally {
          ReactDOMSharedInternals.p = previousPriority, null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
        }
      }
      function noop() {
      }
      function startHostTransition(formFiber, pendingState, action, formData) {
        if (5 !== formFiber.tag) throw Error(formatProdErrorMessage(476));
        var queue = ensureFormComponentIsStateful(formFiber).queue;
        startTransition(
          formFiber,
          queue,
          pendingState,
          sharedNotPendingObject,
          null === action ? noop : function() {
            requestFormReset$1(formFiber);
            return action(formData);
          }
        );
      }
      function ensureFormComponentIsStateful(formFiber) {
        var existingStateHook = formFiber.memoizedState;
        if (null !== existingStateHook) return existingStateHook;
        existingStateHook = {
          memoizedState: sharedNotPendingObject,
          baseState: sharedNotPendingObject,
          baseQueue: null,
          queue: {
            pending: null,
            lanes: 0,
            dispatch: null,
            lastRenderedReducer: basicStateReducer,
            lastRenderedState: sharedNotPendingObject
          },
          next: null
        };
        var initialResetState = {};
        existingStateHook.next = {
          memoizedState: initialResetState,
          baseState: initialResetState,
          baseQueue: null,
          queue: {
            pending: null,
            lanes: 0,
            dispatch: null,
            lastRenderedReducer: basicStateReducer,
            lastRenderedState: initialResetState
          },
          next: null
        };
        formFiber.memoizedState = existingStateHook;
        formFiber = formFiber.alternate;
        null !== formFiber && (formFiber.memoizedState = existingStateHook);
        return existingStateHook;
      }
      function requestFormReset$1(formFiber) {
        var stateHook = ensureFormComponentIsStateful(formFiber);
        null === stateHook.next && (stateHook = formFiber.alternate.memoizedState);
        dispatchSetStateInternal(
          formFiber,
          stateHook.next.queue,
          {},
          requestUpdateLane()
        );
      }
      function useHostTransitionStatus() {
        return readContext(HostTransitionContext);
      }
      function updateId() {
        return updateWorkInProgressHook().memoizedState;
      }
      function updateRefresh() {
        return updateWorkInProgressHook().memoizedState;
      }
      function refreshCache(fiber) {
        for (var provider = fiber.return; null !== provider; ) {
          switch (provider.tag) {
            case 24:
            case 3:
              var lane = requestUpdateLane();
              fiber = createUpdate(lane);
              var root$69 = enqueueUpdate(provider, fiber, lane);
              null !== root$69 && (scheduleUpdateOnFiber(root$69, provider, lane), entangleTransitions(root$69, provider, lane));
              provider = { cache: createCache() };
              fiber.payload = provider;
              return;
          }
          provider = provider.return;
        }
      }
      function dispatchReducerAction(fiber, queue, action) {
        var lane = requestUpdateLane();
        action = {
          lane,
          revertLane: 0,
          gesture: null,
          action,
          hasEagerState: false,
          eagerState: null,
          next: null
        };
        isRenderPhaseUpdate(fiber) ? enqueueRenderPhaseUpdate(queue, action) : (action = enqueueConcurrentHookUpdate(fiber, queue, action, lane), null !== action && (scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane)));
      }
      function dispatchSetState(fiber, queue, action) {
        var lane = requestUpdateLane();
        dispatchSetStateInternal(fiber, queue, action, lane);
      }
      function dispatchSetStateInternal(fiber, queue, action, lane) {
        var update = {
          lane,
          revertLane: 0,
          gesture: null,
          action,
          hasEagerState: false,
          eagerState: null,
          next: null
        };
        if (isRenderPhaseUpdate(fiber)) enqueueRenderPhaseUpdate(queue, update);
        else {
          var alternate = fiber.alternate;
          if (0 === fiber.lanes && (null === alternate || 0 === alternate.lanes) && (alternate = queue.lastRenderedReducer, null !== alternate))
            try {
              var currentState = queue.lastRenderedState, eagerState = alternate(currentState, action);
              update.hasEagerState = true;
              update.eagerState = eagerState;
              if (objectIs(eagerState, currentState))
                return enqueueUpdate$1(fiber, queue, update, 0), null === workInProgressRoot && finishQueueingConcurrentUpdates(), false;
            } catch (error) {
            } finally {
            }
          action = enqueueConcurrentHookUpdate(fiber, queue, update, lane);
          if (null !== action)
            return scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane), true;
        }
        return false;
      }
      function dispatchOptimisticSetState(fiber, throwIfDuringRender, queue, action) {
        action = {
          lane: 2,
          revertLane: requestTransitionLane(),
          gesture: null,
          action,
          hasEagerState: false,
          eagerState: null,
          next: null
        };
        if (isRenderPhaseUpdate(fiber)) {
          if (throwIfDuringRender) throw Error(formatProdErrorMessage(479));
        } else
          throwIfDuringRender = enqueueConcurrentHookUpdate(
            fiber,
            queue,
            action,
            2
          ), null !== throwIfDuringRender && scheduleUpdateOnFiber(throwIfDuringRender, fiber, 2);
      }
      function isRenderPhaseUpdate(fiber) {
        var alternate = fiber.alternate;
        return fiber === currentlyRenderingFiber || null !== alternate && alternate === currentlyRenderingFiber;
      }
      function enqueueRenderPhaseUpdate(queue, update) {
        didScheduleRenderPhaseUpdateDuringThisPass = didScheduleRenderPhaseUpdate = true;
        var pending = queue.pending;
        null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
        queue.pending = update;
      }
      function entangleTransitionUpdate(root2, queue, lane) {
        if (0 !== (lane & 4194048)) {
          var queueLanes = queue.lanes;
          queueLanes &= root2.pendingLanes;
          lane |= queueLanes;
          queue.lanes = lane;
          markRootEntangled(root2, lane);
        }
      }
      var ContextOnlyDispatcher = {
        readContext,
        use,
        useCallback: throwInvalidHookError,
        useContext: throwInvalidHookError,
        useEffect: throwInvalidHookError,
        useImperativeHandle: throwInvalidHookError,
        useLayoutEffect: throwInvalidHookError,
        useInsertionEffect: throwInvalidHookError,
        useMemo: throwInvalidHookError,
        useReducer: throwInvalidHookError,
        useRef: throwInvalidHookError,
        useState: throwInvalidHookError,
        useDebugValue: throwInvalidHookError,
        useDeferredValue: throwInvalidHookError,
        useTransition: throwInvalidHookError,
        useSyncExternalStore: throwInvalidHookError,
        useId: throwInvalidHookError,
        useHostTransitionStatus: throwInvalidHookError,
        useFormState: throwInvalidHookError,
        useActionState: throwInvalidHookError,
        useOptimistic: throwInvalidHookError,
        useMemoCache: throwInvalidHookError,
        useCacheRefresh: throwInvalidHookError
      };
      ContextOnlyDispatcher.useEffectEvent = throwInvalidHookError;
      var HooksDispatcherOnMount = {
        readContext,
        use,
        useCallback: function(callback, deps) {
          mountWorkInProgressHook().memoizedState = [
            callback,
            void 0 === deps ? null : deps
          ];
          return callback;
        },
        useContext: readContext,
        useEffect: mountEffect,
        useImperativeHandle: function(ref, create, deps) {
          deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
          mountEffectImpl(
            4194308,
            4,
            imperativeHandleEffect.bind(null, create, ref),
            deps
          );
        },
        useLayoutEffect: function(create, deps) {
          return mountEffectImpl(4194308, 4, create, deps);
        },
        useInsertionEffect: function(create, deps) {
          mountEffectImpl(4, 2, create, deps);
        },
        useMemo: function(nextCreate, deps) {
          var hook = mountWorkInProgressHook();
          deps = void 0 === deps ? null : deps;
          var nextValue = nextCreate();
          if (shouldDoubleInvokeUserFnsInHooksDEV) {
            setIsStrictModeForDevtools(true);
            try {
              nextCreate();
            } finally {
              setIsStrictModeForDevtools(false);
            }
          }
          hook.memoizedState = [nextValue, deps];
          return nextValue;
        },
        useReducer: function(reducer, initialArg, init) {
          var hook = mountWorkInProgressHook();
          if (void 0 !== init) {
            var initialState = init(initialArg);
            if (shouldDoubleInvokeUserFnsInHooksDEV) {
              setIsStrictModeForDevtools(true);
              try {
                init(initialArg);
              } finally {
                setIsStrictModeForDevtools(false);
              }
            }
          } else initialState = initialArg;
          hook.memoizedState = hook.baseState = initialState;
          reducer = {
            pending: null,
            lanes: 0,
            dispatch: null,
            lastRenderedReducer: reducer,
            lastRenderedState: initialState
          };
          hook.queue = reducer;
          reducer = reducer.dispatch = dispatchReducerAction.bind(
            null,
            currentlyRenderingFiber,
            reducer
          );
          return [hook.memoizedState, reducer];
        },
        useRef: function(initialValue) {
          var hook = mountWorkInProgressHook();
          initialValue = { current: initialValue };
          return hook.memoizedState = initialValue;
        },
        useState: function(initialState) {
          initialState = mountStateImpl(initialState);
          var queue = initialState.queue, dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue);
          queue.dispatch = dispatch;
          return [initialState.memoizedState, dispatch];
        },
        useDebugValue: mountDebugValue,
        useDeferredValue: function(value, initialValue) {
          var hook = mountWorkInProgressHook();
          return mountDeferredValueImpl(hook, value, initialValue);
        },
        useTransition: function() {
          var stateHook = mountStateImpl(false);
          stateHook = startTransition.bind(
            null,
            currentlyRenderingFiber,
            stateHook.queue,
            true,
            false
          );
          mountWorkInProgressHook().memoizedState = stateHook;
          return [false, stateHook];
        },
        useSyncExternalStore: function(subscribe2, getSnapshot, getServerSnapshot) {
          var fiber = currentlyRenderingFiber, hook = mountWorkInProgressHook();
          if (isHydrating) {
            if (void 0 === getServerSnapshot)
              throw Error(formatProdErrorMessage(407));
            getServerSnapshot = getServerSnapshot();
          } else {
            getServerSnapshot = getSnapshot();
            if (null === workInProgressRoot)
              throw Error(formatProdErrorMessage(349));
            0 !== (workInProgressRootRenderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
          }
          hook.memoizedState = getServerSnapshot;
          var inst = { value: getServerSnapshot, getSnapshot };
          hook.queue = inst;
          mountEffect(subscribeToStore.bind(null, fiber, inst, subscribe2), [
            subscribe2
          ]);
          fiber.flags |= 2048;
          pushSimpleEffect(
            9,
            { destroy: void 0 },
            updateStoreInstance.bind(
              null,
              fiber,
              inst,
              getServerSnapshot,
              getSnapshot
            ),
            null
          );
          return getServerSnapshot;
        },
        useId: function() {
          var hook = mountWorkInProgressHook(), identifierPrefix = workInProgressRoot.identifierPrefix;
          if (isHydrating) {
            var JSCompiler_inline_result = treeContextOverflow;
            var idWithLeadingBit = treeContextId;
            JSCompiler_inline_result = (idWithLeadingBit & ~(1 << 32 - clz32(idWithLeadingBit) - 1)).toString(32) + JSCompiler_inline_result;
            identifierPrefix = "_" + identifierPrefix + "R_" + JSCompiler_inline_result;
            JSCompiler_inline_result = localIdCounter++;
            0 < JSCompiler_inline_result && (identifierPrefix += "H" + JSCompiler_inline_result.toString(32));
            identifierPrefix += "_";
          } else
            JSCompiler_inline_result = globalClientIdCounter++, identifierPrefix = "_" + identifierPrefix + "r_" + JSCompiler_inline_result.toString(32) + "_";
          return hook.memoizedState = identifierPrefix;
        },
        useHostTransitionStatus,
        useFormState: mountActionState,
        useActionState: mountActionState,
        useOptimistic: function(passthrough) {
          var hook = mountWorkInProgressHook();
          hook.memoizedState = hook.baseState = passthrough;
          var queue = {
            pending: null,
            lanes: 0,
            dispatch: null,
            lastRenderedReducer: null,
            lastRenderedState: null
          };
          hook.queue = queue;
          hook = dispatchOptimisticSetState.bind(
            null,
            currentlyRenderingFiber,
            true,
            queue
          );
          queue.dispatch = hook;
          return [passthrough, hook];
        },
        useMemoCache,
        useCacheRefresh: function() {
          return mountWorkInProgressHook().memoizedState = refreshCache.bind(
            null,
            currentlyRenderingFiber
          );
        },
        useEffectEvent: function(callback) {
          var hook = mountWorkInProgressHook(), ref = { impl: callback };
          hook.memoizedState = ref;
          return function() {
            if (0 !== (executionContext & 2))
              throw Error(formatProdErrorMessage(440));
            return ref.impl.apply(void 0, arguments);
          };
        }
      };
      var HooksDispatcherOnUpdate = {
        readContext,
        use,
        useCallback: updateCallback,
        useContext: readContext,
        useEffect: updateEffect2,
        useImperativeHandle: updateImperativeHandle,
        useInsertionEffect: updateInsertionEffect,
        useLayoutEffect: updateLayoutEffect,
        useMemo: updateMemo,
        useReducer: updateReducer,
        useRef: updateRef,
        useState: function() {
          return updateReducer(basicStateReducer);
        },
        useDebugValue: mountDebugValue,
        useDeferredValue: function(value, initialValue) {
          var hook = updateWorkInProgressHook();
          return updateDeferredValueImpl(
            hook,
            currentHook.memoizedState,
            value,
            initialValue
          );
        },
        useTransition: function() {
          var booleanOrThenable = updateReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
          return [
            "boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable),
            start
          ];
        },
        useSyncExternalStore: updateSyncExternalStore,
        useId: updateId,
        useHostTransitionStatus,
        useFormState: updateActionState,
        useActionState: updateActionState,
        useOptimistic: function(passthrough, reducer) {
          var hook = updateWorkInProgressHook();
          return updateOptimisticImpl(hook, currentHook, passthrough, reducer);
        },
        useMemoCache,
        useCacheRefresh: updateRefresh
      };
      HooksDispatcherOnUpdate.useEffectEvent = updateEvent;
      var HooksDispatcherOnRerender = {
        readContext,
        use,
        useCallback: updateCallback,
        useContext: readContext,
        useEffect: updateEffect2,
        useImperativeHandle: updateImperativeHandle,
        useInsertionEffect: updateInsertionEffect,
        useLayoutEffect: updateLayoutEffect,
        useMemo: updateMemo,
        useReducer: rerenderReducer,
        useRef: updateRef,
        useState: function() {
          return rerenderReducer(basicStateReducer);
        },
        useDebugValue: mountDebugValue,
        useDeferredValue: function(value, initialValue) {
          var hook = updateWorkInProgressHook();
          return null === currentHook ? mountDeferredValueImpl(hook, value, initialValue) : updateDeferredValueImpl(
            hook,
            currentHook.memoizedState,
            value,
            initialValue
          );
        },
        useTransition: function() {
          var booleanOrThenable = rerenderReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
          return [
            "boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable),
            start
          ];
        },
        useSyncExternalStore: updateSyncExternalStore,
        useId: updateId,
        useHostTransitionStatus,
        useFormState: rerenderActionState,
        useActionState: rerenderActionState,
        useOptimistic: function(passthrough, reducer) {
          var hook = updateWorkInProgressHook();
          if (null !== currentHook)
            return updateOptimisticImpl(hook, currentHook, passthrough, reducer);
          hook.baseState = passthrough;
          return [passthrough, hook.queue.dispatch];
        },
        useMemoCache,
        useCacheRefresh: updateRefresh
      };
      HooksDispatcherOnRerender.useEffectEvent = updateEvent;
      function applyDerivedStateFromProps(workInProgress2, ctor, getDerivedStateFromProps, nextProps) {
        ctor = workInProgress2.memoizedState;
        getDerivedStateFromProps = getDerivedStateFromProps(nextProps, ctor);
        getDerivedStateFromProps = null === getDerivedStateFromProps || void 0 === getDerivedStateFromProps ? ctor : assign({}, ctor, getDerivedStateFromProps);
        workInProgress2.memoizedState = getDerivedStateFromProps;
        0 === workInProgress2.lanes && (workInProgress2.updateQueue.baseState = getDerivedStateFromProps);
      }
      var classComponentUpdater = {
        enqueueSetState: function(inst, payload, callback) {
          inst = inst._reactInternals;
          var lane = requestUpdateLane(), update = createUpdate(lane);
          update.payload = payload;
          void 0 !== callback && null !== callback && (update.callback = callback);
          payload = enqueueUpdate(inst, update, lane);
          null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
        },
        enqueueReplaceState: function(inst, payload, callback) {
          inst = inst._reactInternals;
          var lane = requestUpdateLane(), update = createUpdate(lane);
          update.tag = 1;
          update.payload = payload;
          void 0 !== callback && null !== callback && (update.callback = callback);
          payload = enqueueUpdate(inst, update, lane);
          null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
        },
        enqueueForceUpdate: function(inst, callback) {
          inst = inst._reactInternals;
          var lane = requestUpdateLane(), update = createUpdate(lane);
          update.tag = 2;
          void 0 !== callback && null !== callback && (update.callback = callback);
          callback = enqueueUpdate(inst, update, lane);
          null !== callback && (scheduleUpdateOnFiber(callback, inst, lane), entangleTransitions(callback, inst, lane));
        }
      };
      function checkShouldComponentUpdate(workInProgress2, ctor, oldProps, newProps, oldState, newState, nextContext) {
        workInProgress2 = workInProgress2.stateNode;
        return "function" === typeof workInProgress2.shouldComponentUpdate ? workInProgress2.shouldComponentUpdate(newProps, newState, nextContext) : ctor.prototype && ctor.prototype.isPureReactComponent ? !shallowEqual(oldProps, newProps) || !shallowEqual(oldState, newState) : true;
      }
      function callComponentWillReceiveProps(workInProgress2, instance, newProps, nextContext) {
        workInProgress2 = instance.state;
        "function" === typeof instance.componentWillReceiveProps && instance.componentWillReceiveProps(newProps, nextContext);
        "function" === typeof instance.UNSAFE_componentWillReceiveProps && instance.UNSAFE_componentWillReceiveProps(newProps, nextContext);
        instance.state !== workInProgress2 && classComponentUpdater.enqueueReplaceState(instance, instance.state, null);
      }
      function resolveClassComponentProps(Component, baseProps) {
        var newProps = baseProps;
        if ("ref" in baseProps) {
          newProps = {};
          for (var propName in baseProps)
            "ref" !== propName && (newProps[propName] = baseProps[propName]);
        }
        if (Component = Component.defaultProps) {
          newProps === baseProps && (newProps = assign({}, newProps));
          for (var propName$73 in Component)
            void 0 === newProps[propName$73] && (newProps[propName$73] = Component[propName$73]);
        }
        return newProps;
      }
      function defaultOnUncaughtError(error) {
        reportGlobalError(error);
      }
      function defaultOnCaughtError(error) {
        console.error(error);
      }
      function defaultOnRecoverableError(error) {
        reportGlobalError(error);
      }
      function logUncaughtError(root2, errorInfo) {
        try {
          var onUncaughtError = root2.onUncaughtError;
          onUncaughtError(errorInfo.value, { componentStack: errorInfo.stack });
        } catch (e$74) {
          setTimeout(function() {
            throw e$74;
          });
        }
      }
      function logCaughtError(root2, boundary, errorInfo) {
        try {
          var onCaughtError = root2.onCaughtError;
          onCaughtError(errorInfo.value, {
            componentStack: errorInfo.stack,
            errorBoundary: 1 === boundary.tag ? boundary.stateNode : null
          });
        } catch (e$75) {
          setTimeout(function() {
            throw e$75;
          });
        }
      }
      function createRootErrorUpdate(root2, errorInfo, lane) {
        lane = createUpdate(lane);
        lane.tag = 3;
        lane.payload = { element: null };
        lane.callback = function() {
          logUncaughtError(root2, errorInfo);
        };
        return lane;
      }
      function createClassErrorUpdate(lane) {
        lane = createUpdate(lane);
        lane.tag = 3;
        return lane;
      }
      function initializeClassErrorUpdate(update, root2, fiber, errorInfo) {
        var getDerivedStateFromError = fiber.type.getDerivedStateFromError;
        if ("function" === typeof getDerivedStateFromError) {
          var error = errorInfo.value;
          update.payload = function() {
            return getDerivedStateFromError(error);
          };
          update.callback = function() {
            logCaughtError(root2, fiber, errorInfo);
          };
        }
        var inst = fiber.stateNode;
        null !== inst && "function" === typeof inst.componentDidCatch && (update.callback = function() {
          logCaughtError(root2, fiber, errorInfo);
          "function" !== typeof getDerivedStateFromError && (null === legacyErrorBoundariesThatAlreadyFailed ? legacyErrorBoundariesThatAlreadyFailed = /* @__PURE__ */ new Set([this]) : legacyErrorBoundariesThatAlreadyFailed.add(this));
          var stack = errorInfo.stack;
          this.componentDidCatch(errorInfo.value, {
            componentStack: null !== stack ? stack : ""
          });
        });
      }
      function throwException(root2, returnFiber, sourceFiber, value, rootRenderLanes) {
        sourceFiber.flags |= 32768;
        if (null !== value && "object" === typeof value && "function" === typeof value.then) {
          returnFiber = sourceFiber.alternate;
          null !== returnFiber && propagateParentContextChanges(
            returnFiber,
            sourceFiber,
            rootRenderLanes,
            true
          );
          sourceFiber = suspenseHandlerStackCursor.current;
          if (null !== sourceFiber) {
            switch (sourceFiber.tag) {
              case 31:
              case 13:
                return null === shellBoundary ? renderDidSuspendDelayIfPossible() : null === sourceFiber.alternate && 0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 3), sourceFiber.flags &= -257, sourceFiber.flags |= 65536, sourceFiber.lanes = rootRenderLanes, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? sourceFiber.updateQueue = /* @__PURE__ */ new Set([value]) : returnFiber.add(value), attachPingListener(root2, value, rootRenderLanes)), false;
              case 22:
                return sourceFiber.flags |= 65536, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? (returnFiber = {
                  transitions: null,
                  markerInstances: null,
                  retryQueue: /* @__PURE__ */ new Set([value])
                }, sourceFiber.updateQueue = returnFiber) : (sourceFiber = returnFiber.retryQueue, null === sourceFiber ? returnFiber.retryQueue = /* @__PURE__ */ new Set([value]) : sourceFiber.add(value)), attachPingListener(root2, value, rootRenderLanes)), false;
            }
            throw Error(formatProdErrorMessage(435, sourceFiber.tag));
          }
          attachPingListener(root2, value, rootRenderLanes);
          renderDidSuspendDelayIfPossible();
          return false;
        }
        if (isHydrating)
          return returnFiber = suspenseHandlerStackCursor.current, null !== returnFiber ? (0 === (returnFiber.flags & 65536) && (returnFiber.flags |= 256), returnFiber.flags |= 65536, returnFiber.lanes = rootRenderLanes, value !== HydrationMismatchException && (root2 = Error(formatProdErrorMessage(422), { cause: value }), queueHydrationError(createCapturedValueAtFiber(root2, sourceFiber)))) : (value !== HydrationMismatchException && (returnFiber = Error(formatProdErrorMessage(423), {
            cause: value
          }), queueHydrationError(
            createCapturedValueAtFiber(returnFiber, sourceFiber)
          )), root2 = root2.current.alternate, root2.flags |= 65536, rootRenderLanes &= -rootRenderLanes, root2.lanes |= rootRenderLanes, value = createCapturedValueAtFiber(value, sourceFiber), rootRenderLanes = createRootErrorUpdate(
            root2.stateNode,
            value,
            rootRenderLanes
          ), enqueueCapturedUpdate(root2, rootRenderLanes), 4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2)), false;
        var wrapperError = Error(formatProdErrorMessage(520), { cause: value });
        wrapperError = createCapturedValueAtFiber(wrapperError, sourceFiber);
        null === workInProgressRootConcurrentErrors ? workInProgressRootConcurrentErrors = [wrapperError] : workInProgressRootConcurrentErrors.push(wrapperError);
        4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2);
        if (null === returnFiber) return true;
        value = createCapturedValueAtFiber(value, sourceFiber);
        sourceFiber = returnFiber;
        do {
          switch (sourceFiber.tag) {
            case 3:
              return sourceFiber.flags |= 65536, root2 = rootRenderLanes & -rootRenderLanes, sourceFiber.lanes |= root2, root2 = createRootErrorUpdate(sourceFiber.stateNode, value, root2), enqueueCapturedUpdate(sourceFiber, root2), false;
            case 1:
              if (returnFiber = sourceFiber.type, wrapperError = sourceFiber.stateNode, 0 === (sourceFiber.flags & 128) && ("function" === typeof returnFiber.getDerivedStateFromError || null !== wrapperError && "function" === typeof wrapperError.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(wrapperError))))
                return sourceFiber.flags |= 65536, rootRenderLanes &= -rootRenderLanes, sourceFiber.lanes |= rootRenderLanes, rootRenderLanes = createClassErrorUpdate(rootRenderLanes), initializeClassErrorUpdate(
                  rootRenderLanes,
                  root2,
                  sourceFiber,
                  value
                ), enqueueCapturedUpdate(sourceFiber, rootRenderLanes), false;
          }
          sourceFiber = sourceFiber.return;
        } while (null !== sourceFiber);
        return false;
      }
      var SelectiveHydrationException = Error(formatProdErrorMessage(461));
      var didReceiveUpdate = false;
      function reconcileChildren(current, workInProgress2, nextChildren, renderLanes2) {
        workInProgress2.child = null === current ? mountChildFibers(workInProgress2, null, nextChildren, renderLanes2) : reconcileChildFibers(
          workInProgress2,
          current.child,
          nextChildren,
          renderLanes2
        );
      }
      function updateForwardRef(current, workInProgress2, Component, nextProps, renderLanes2) {
        Component = Component.render;
        var ref = workInProgress2.ref;
        if ("ref" in nextProps) {
          var propsWithoutRef = {};
          for (var key in nextProps)
            "ref" !== key && (propsWithoutRef[key] = nextProps[key]);
        } else propsWithoutRef = nextProps;
        prepareToReadContext(workInProgress2);
        nextProps = renderWithHooks(
          current,
          workInProgress2,
          Component,
          propsWithoutRef,
          ref,
          renderLanes2
        );
        key = checkDidRenderIdHook();
        if (null !== current && !didReceiveUpdate)
          return bailoutHooks(current, workInProgress2, renderLanes2), bailoutOnAlreadyFinishedWork(current, workInProgress2, renderLanes2);
        isHydrating && key && pushMaterializedTreeId(workInProgress2);
        workInProgress2.flags |= 1;
        reconcileChildren(current, workInProgress2, nextProps, renderLanes2);
        return workInProgress2.child;
      }
      function updateMemoComponent(current, workInProgress2, Component, nextProps, renderLanes2) {
        if (null === current) {
          var type = Component.type;
          if ("function" === typeof type && !shouldConstruct(type) && void 0 === type.defaultProps && null === Component.compare)
            return workInProgress2.tag = 15, workInProgress2.type = type, updateSimpleMemoComponent(
              current,
              workInProgress2,
              type,
              nextProps,
              renderLanes2
            );
          current = createFiberFromTypeAndProps(
            Component.type,
            null,
            nextProps,
            workInProgress2,
            workInProgress2.mode,
            renderLanes2
          );
          current.ref = workInProgress2.ref;
          current.return = workInProgress2;
          return workInProgress2.child = current;
        }
        type = current.child;
        if (!checkScheduledUpdateOrContext(current, renderLanes2)) {
          var prevProps = type.memoizedProps;
          Component = Component.compare;
          Component = null !== Component ? Component : shallowEqual;
          if (Component(prevProps, nextProps) && current.ref === workInProgress2.ref)
            return bailoutOnAlreadyFinishedWork(current, workInProgress2, renderLanes2);
        }
        workInProgress2.flags |= 1;
        current = createWorkInProgress(type, nextProps);
        current.ref = workInProgress2.ref;
        current.return = workInProgress2;
        return workInProgress2.child = current;
      }
      function updateSimpleMemoComponent(current, workInProgress2, Component, nextProps, renderLanes2) {
        if (null !== current) {
          var prevProps = current.memoizedProps;
          if (shallowEqual(prevProps, nextProps) && current.ref === workInProgress2.ref)
            if (didReceiveUpdate = false, workInProgress2.pendingProps = nextProps = prevProps, checkScheduledUpdateOrContext(current, renderLanes2))
              0 !== (current.flags & 131072) && (didReceiveUpdate = true);
            else
              return workInProgress2.lanes = current.lanes, bailoutOnAlreadyFinishedWork(current, workInProgress2, renderLanes2);
        }
        return updateFunctionComponent(
          current,
          workInProgress2,
          Component,
          nextProps,
          renderLanes2
        );
      }
      function updateOffscreenComponent(current, workInProgress2, renderLanes2, nextProps) {
        var nextChildren = nextProps.children, prevState = null !== current ? current.memoizedState : null;
        null === current && null === workInProgress2.stateNode && (workInProgress2.stateNode = {
          _visibility: 1,
          _pendingMarkers: null,
          _retryCache: null,
          _transitions: null
        });
        if ("hidden" === nextProps.mode) {
          if (0 !== (workInProgress2.flags & 128)) {
            prevState = null !== prevState ? prevState.baseLanes | renderLanes2 : renderLanes2;
            if (null !== current) {
              nextProps = workInProgress2.child = current.child;
              for (nextChildren = 0; null !== nextProps; )
                nextChildren = nextChildren | nextProps.lanes | nextProps.childLanes, nextProps = nextProps.sibling;
              nextProps = nextChildren & ~prevState;
            } else nextProps = 0, workInProgress2.child = null;
            return deferHiddenOffscreenComponent(
              current,
              workInProgress2,
              prevState,
              renderLanes2,
              nextProps
            );
          }
          if (0 !== (renderLanes2 & 536870912))
            workInProgress2.memoizedState = { baseLanes: 0, cachePool: null }, null !== current && pushTransition(
              workInProgress2,
              null !== prevState ? prevState.cachePool : null
            ), null !== prevState ? pushHiddenContext(workInProgress2, prevState) : reuseHiddenContextOnStack(), pushOffscreenSuspenseHandler(workInProgress2);
          else
            return nextProps = workInProgress2.lanes = 536870912, deferHiddenOffscreenComponent(
              current,
              workInProgress2,
              null !== prevState ? prevState.baseLanes | renderLanes2 : renderLanes2,
              renderLanes2,
              nextProps
            );
        } else
          null !== prevState ? (pushTransition(workInProgress2, prevState.cachePool), pushHiddenContext(workInProgress2, prevState), reuseSuspenseHandlerOnStack(workInProgress2), workInProgress2.memoizedState = null) : (null !== current && pushTransition(workInProgress2, null), reuseHiddenContextOnStack(), reuseSuspenseHandlerOnStack(workInProgress2));
        reconcileChildren(current, workInProgress2, nextChildren, renderLanes2);
        return workInProgress2.child;
      }
      function bailoutOffscreenComponent(current, workInProgress2) {
        null !== current && 22 === current.tag || null !== workInProgress2.stateNode || (workInProgress2.stateNode = {
          _visibility: 1,
          _pendingMarkers: null,
          _retryCache: null,
          _transitions: null
        });
        return workInProgress2.sibling;
      }
      function deferHiddenOffscreenComponent(current, workInProgress2, nextBaseLanes, renderLanes2, remainingChildLanes) {
        var JSCompiler_inline_result = peekCacheFromPool();
        JSCompiler_inline_result = null === JSCompiler_inline_result ? null : { parent: CacheContext._currentValue, pool: JSCompiler_inline_result };
        workInProgress2.memoizedState = {
          baseLanes: nextBaseLanes,
          cachePool: JSCompiler_inline_result
        };
        null !== current && pushTransition(workInProgress2, null);
        reuseHiddenContextOnStack();
        pushOffscreenSuspenseHandler(workInProgress2);
        null !== current && propagateParentContextChanges(current, workInProgress2, renderLanes2, true);
        workInProgress2.childLanes = remainingChildLanes;
        return null;
      }
      function mountActivityChildren(workInProgress2, nextProps) {
        nextProps = mountWorkInProgressOffscreenFiber(
          { mode: nextProps.mode, children: nextProps.children },
          workInProgress2.mode
        );
        nextProps.ref = workInProgress2.ref;
        workInProgress2.child = nextProps;
        nextProps.return = workInProgress2;
        return nextProps;
      }
      function retryActivityComponentWithoutHydrating(current, workInProgress2, renderLanes2) {
        reconcileChildFibers(workInProgress2, current.child, null, renderLanes2);
        current = mountActivityChildren(workInProgress2, workInProgress2.pendingProps);
        current.flags |= 2;
        popSuspenseHandler(workInProgress2);
        workInProgress2.memoizedState = null;
        return current;
      }
      function updateActivityComponent(current, workInProgress2, renderLanes2) {
        var nextProps = workInProgress2.pendingProps, didSuspend = 0 !== (workInProgress2.flags & 128);
        workInProgress2.flags &= -129;
        if (null === current) {
          if (isHydrating) {
            if ("hidden" === nextProps.mode)
              return current = mountActivityChildren(workInProgress2, nextProps), workInProgress2.lanes = 536870912, bailoutOffscreenComponent(null, current);
            pushDehydratedActivitySuspenseHandler(workInProgress2);
            (current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(
              current,
              rootOrSingletonContext
            ), current = null !== current && "&" === current.data ? current : null, null !== current && (workInProgress2.memoizedState = {
              dehydrated: current,
              treeContext: null !== treeContextProvider ? { id: treeContextId, overflow: treeContextOverflow } : null,
              retryLane: 536870912,
              hydrationErrors: null
            }, renderLanes2 = createFiberFromDehydratedFragment(current), renderLanes2.return = workInProgress2, workInProgress2.child = renderLanes2, hydrationParentFiber = workInProgress2, nextHydratableInstance = null)) : current = null;
            if (null === current) throw throwOnHydrationMismatch(workInProgress2);
            workInProgress2.lanes = 536870912;
            return null;
          }
          return mountActivityChildren(workInProgress2, nextProps);
        }
        var prevState = current.memoizedState;
        if (null !== prevState) {
          var dehydrated = prevState.dehydrated;
          pushDehydratedActivitySuspenseHandler(workInProgress2);
          if (didSuspend)
            if (workInProgress2.flags & 256)
              workInProgress2.flags &= -257, workInProgress2 = retryActivityComponentWithoutHydrating(
                current,
                workInProgress2,
                renderLanes2
              );
            else if (null !== workInProgress2.memoizedState)
              workInProgress2.child = current.child, workInProgress2.flags |= 128, workInProgress2 = null;
            else throw Error(formatProdErrorMessage(558));
          else if (didReceiveUpdate || propagateParentContextChanges(current, workInProgress2, renderLanes2, false), didSuspend = 0 !== (renderLanes2 & current.childLanes), didReceiveUpdate || didSuspend) {
            nextProps = workInProgressRoot;
            if (null !== nextProps && (dehydrated = getBumpedLaneForHydration(nextProps, renderLanes2), 0 !== dehydrated && dehydrated !== prevState.retryLane))
              throw prevState.retryLane = dehydrated, enqueueConcurrentRenderForLane(current, dehydrated), scheduleUpdateOnFiber(nextProps, current, dehydrated), SelectiveHydrationException;
            renderDidSuspendDelayIfPossible();
            workInProgress2 = retryActivityComponentWithoutHydrating(
              current,
              workInProgress2,
              renderLanes2
            );
          } else
            current = prevState.treeContext, nextHydratableInstance = getNextHydratable(dehydrated.nextSibling), hydrationParentFiber = workInProgress2, isHydrating = true, hydrationErrors = null, rootOrSingletonContext = false, null !== current && restoreSuspendedTreeContext(workInProgress2, current), workInProgress2 = mountActivityChildren(workInProgress2, nextProps), workInProgress2.flags |= 4096;
          return workInProgress2;
        }
        current = createWorkInProgress(current.child, {
          mode: nextProps.mode,
          children: nextProps.children
        });
        current.ref = workInProgress2.ref;
        workInProgress2.child = current;
        current.return = workInProgress2;
        return current;
      }
      function markRef(current, workInProgress2) {
        var ref = workInProgress2.ref;
        if (null === ref)
          null !== current && null !== current.ref && (workInProgress2.flags |= 4194816);
        else {
          if ("function" !== typeof ref && "object" !== typeof ref)
            throw Error(formatProdErrorMessage(284));
          if (null === current || current.ref !== ref)
            workInProgress2.flags |= 4194816;
        }
      }
      function updateFunctionComponent(current, workInProgress2, Component, nextProps, renderLanes2) {
        prepareToReadContext(workInProgress2);
        Component = renderWithHooks(
          current,
          workInProgress2,
          Component,
          nextProps,
          void 0,
          renderLanes2
        );
        nextProps = checkDidRenderIdHook();
        if (null !== current && !didReceiveUpdate)
          return bailoutHooks(current, workInProgress2, renderLanes2), bailoutOnAlreadyFinishedWork(current, workInProgress2, renderLanes2);
        isHydrating && nextProps && pushMaterializedTreeId(workInProgress2);
        workInProgress2.flags |= 1;
        reconcileChildren(current, workInProgress2, Component, renderLanes2);
        return workInProgress2.child;
      }
      function replayFunctionComponent(current, workInProgress2, nextProps, Component, secondArg, renderLanes2) {
        prepareToReadContext(workInProgress2);
        workInProgress2.updateQueue = null;
        nextProps = renderWithHooksAgain(
          workInProgress2,
          Component,
          nextProps,
          secondArg
        );
        finishRenderingHooks(current);
        Component = checkDidRenderIdHook();
        if (null !== current && !didReceiveUpdate)
          return bailoutHooks(current, workInProgress2, renderLanes2), bailoutOnAlreadyFinishedWork(current, workInProgress2, renderLanes2);
        isHydrating && Component && pushMaterializedTreeId(workInProgress2);
        workInProgress2.flags |= 1;
        reconcileChildren(current, workInProgress2, nextProps, renderLanes2);
        return workInProgress2.child;
      }
      function updateClassComponent(current, workInProgress2, Component, nextProps, renderLanes2) {
        prepareToReadContext(workInProgress2);
        if (null === workInProgress2.stateNode) {
          var context = emptyContextObject, contextType = Component.contextType;
          "object" === typeof contextType && null !== contextType && (context = readContext(contextType));
          context = new Component(nextProps, context);
          workInProgress2.memoizedState = null !== context.state && void 0 !== context.state ? context.state : null;
          context.updater = classComponentUpdater;
          workInProgress2.stateNode = context;
          context._reactInternals = workInProgress2;
          context = workInProgress2.stateNode;
          context.props = nextProps;
          context.state = workInProgress2.memoizedState;
          context.refs = {};
          initializeUpdateQueue(workInProgress2);
          contextType = Component.contextType;
          context.context = "object" === typeof contextType && null !== contextType ? readContext(contextType) : emptyContextObject;
          context.state = workInProgress2.memoizedState;
          contextType = Component.getDerivedStateFromProps;
          "function" === typeof contextType && (applyDerivedStateFromProps(
            workInProgress2,
            Component,
            contextType,
            nextProps
          ), context.state = workInProgress2.memoizedState);
          "function" === typeof Component.getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || (contextType = context.state, "function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount(), contextType !== context.state && classComponentUpdater.enqueueReplaceState(context, context.state, null), processUpdateQueue(workInProgress2, nextProps, context, renderLanes2), suspendIfUpdateReadFromEntangledAsyncAction(), context.state = workInProgress2.memoizedState);
          "function" === typeof context.componentDidMount && (workInProgress2.flags |= 4194308);
          nextProps = true;
        } else if (null === current) {
          context = workInProgress2.stateNode;
          var unresolvedOldProps = workInProgress2.memoizedProps, oldProps = resolveClassComponentProps(Component, unresolvedOldProps);
          context.props = oldProps;
          var oldContext = context.context, contextType$jscomp$0 = Component.contextType;
          contextType = emptyContextObject;
          "object" === typeof contextType$jscomp$0 && null !== contextType$jscomp$0 && (contextType = readContext(contextType$jscomp$0));
          var getDerivedStateFromProps = Component.getDerivedStateFromProps;
          contextType$jscomp$0 = "function" === typeof getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate;
          unresolvedOldProps = workInProgress2.pendingProps !== unresolvedOldProps;
          contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (unresolvedOldProps || oldContext !== contextType) && callComponentWillReceiveProps(
            workInProgress2,
            context,
            nextProps,
            contextType
          );
          hasForceUpdate = false;
          var oldState = workInProgress2.memoizedState;
          context.state = oldState;
          processUpdateQueue(workInProgress2, nextProps, context, renderLanes2);
          suspendIfUpdateReadFromEntangledAsyncAction();
          oldContext = workInProgress2.memoizedState;
          unresolvedOldProps || oldState !== oldContext || hasForceUpdate ? ("function" === typeof getDerivedStateFromProps && (applyDerivedStateFromProps(
            workInProgress2,
            Component,
            getDerivedStateFromProps,
            nextProps
          ), oldContext = workInProgress2.memoizedState), (oldProps = hasForceUpdate || checkShouldComponentUpdate(
            workInProgress2,
            Component,
            oldProps,
            nextProps,
            oldState,
            oldContext,
            contextType
          )) ? (contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || ("function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount()), "function" === typeof context.componentDidMount && (workInProgress2.flags |= 4194308)) : ("function" === typeof context.componentDidMount && (workInProgress2.flags |= 4194308), workInProgress2.memoizedProps = nextProps, workInProgress2.memoizedState = oldContext), context.props = nextProps, context.state = oldContext, context.context = contextType, nextProps = oldProps) : ("function" === typeof context.componentDidMount && (workInProgress2.flags |= 4194308), nextProps = false);
        } else {
          context = workInProgress2.stateNode;
          cloneUpdateQueue(current, workInProgress2);
          contextType = workInProgress2.memoizedProps;
          contextType$jscomp$0 = resolveClassComponentProps(Component, contextType);
          context.props = contextType$jscomp$0;
          getDerivedStateFromProps = workInProgress2.pendingProps;
          oldState = context.context;
          oldContext = Component.contextType;
          oldProps = emptyContextObject;
          "object" === typeof oldContext && null !== oldContext && (oldProps = readContext(oldContext));
          unresolvedOldProps = Component.getDerivedStateFromProps;
          (oldContext = "function" === typeof unresolvedOldProps || "function" === typeof context.getSnapshotBeforeUpdate) || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (contextType !== getDerivedStateFromProps || oldState !== oldProps) && callComponentWillReceiveProps(
            workInProgress2,
            context,
            nextProps,
            oldProps
          );
          hasForceUpdate = false;
          oldState = workInProgress2.memoizedState;
          context.state = oldState;
          processUpdateQueue(workInProgress2, nextProps, context, renderLanes2);
          suspendIfUpdateReadFromEntangledAsyncAction();
          var newState = workInProgress2.memoizedState;
          contextType !== getDerivedStateFromProps || oldState !== newState || hasForceUpdate || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies) ? ("function" === typeof unresolvedOldProps && (applyDerivedStateFromProps(
            workInProgress2,
            Component,
            unresolvedOldProps,
            nextProps
          ), newState = workInProgress2.memoizedState), (contextType$jscomp$0 = hasForceUpdate || checkShouldComponentUpdate(
            workInProgress2,
            Component,
            contextType$jscomp$0,
            nextProps,
            oldState,
            newState,
            oldProps
          ) || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies)) ? (oldContext || "function" !== typeof context.UNSAFE_componentWillUpdate && "function" !== typeof context.componentWillUpdate || ("function" === typeof context.componentWillUpdate && context.componentWillUpdate(nextProps, newState, oldProps), "function" === typeof context.UNSAFE_componentWillUpdate && context.UNSAFE_componentWillUpdate(
            nextProps,
            newState,
            oldProps
          )), "function" === typeof context.componentDidUpdate && (workInProgress2.flags |= 4), "function" === typeof context.getSnapshotBeforeUpdate && (workInProgress2.flags |= 1024)) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress2.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress2.flags |= 1024), workInProgress2.memoizedProps = nextProps, workInProgress2.memoizedState = newState), context.props = nextProps, context.state = newState, context.context = oldProps, nextProps = contextType$jscomp$0) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress2.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress2.flags |= 1024), nextProps = false);
        }
        context = nextProps;
        markRef(current, workInProgress2);
        nextProps = 0 !== (workInProgress2.flags & 128);
        context || nextProps ? (context = workInProgress2.stateNode, Component = nextProps && "function" !== typeof Component.getDerivedStateFromError ? null : context.render(), workInProgress2.flags |= 1, null !== current && nextProps ? (workInProgress2.child = reconcileChildFibers(
          workInProgress2,
          current.child,
          null,
          renderLanes2
        ), workInProgress2.child = reconcileChildFibers(
          workInProgress2,
          null,
          Component,
          renderLanes2
        )) : reconcileChildren(current, workInProgress2, Component, renderLanes2), workInProgress2.memoizedState = context.state, current = workInProgress2.child) : current = bailoutOnAlreadyFinishedWork(
          current,
          workInProgress2,
          renderLanes2
        );
        return current;
      }
      function mountHostRootWithoutHydrating(current, workInProgress2, nextChildren, renderLanes2) {
        resetHydrationState();
        workInProgress2.flags |= 256;
        reconcileChildren(current, workInProgress2, nextChildren, renderLanes2);
        return workInProgress2.child;
      }
      var SUSPENDED_MARKER = {
        dehydrated: null,
        treeContext: null,
        retryLane: 0,
        hydrationErrors: null
      };
      function mountSuspenseOffscreenState(renderLanes2) {
        return { baseLanes: renderLanes2, cachePool: getSuspendedCache() };
      }
      function getRemainingWorkInPrimaryTree(current, primaryTreeDidDefer, renderLanes2) {
        current = null !== current ? current.childLanes & ~renderLanes2 : 0;
        primaryTreeDidDefer && (current |= workInProgressDeferredLane);
        return current;
      }
      function updateSuspenseComponent(current, workInProgress2, renderLanes2) {
        var nextProps = workInProgress2.pendingProps, showFallback = false, didSuspend = 0 !== (workInProgress2.flags & 128), JSCompiler_temp;
        (JSCompiler_temp = didSuspend) || (JSCompiler_temp = null !== current && null === current.memoizedState ? false : 0 !== (suspenseStackCursor.current & 2));
        JSCompiler_temp && (showFallback = true, workInProgress2.flags &= -129);
        JSCompiler_temp = 0 !== (workInProgress2.flags & 32);
        workInProgress2.flags &= -33;
        if (null === current) {
          if (isHydrating) {
            showFallback ? pushPrimaryTreeSuspenseHandler(workInProgress2) : reuseSuspenseHandlerOnStack(workInProgress2);
            (current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(
              current,
              rootOrSingletonContext
            ), current = null !== current && "&" !== current.data ? current : null, null !== current && (workInProgress2.memoizedState = {
              dehydrated: current,
              treeContext: null !== treeContextProvider ? { id: treeContextId, overflow: treeContextOverflow } : null,
              retryLane: 536870912,
              hydrationErrors: null
            }, renderLanes2 = createFiberFromDehydratedFragment(current), renderLanes2.return = workInProgress2, workInProgress2.child = renderLanes2, hydrationParentFiber = workInProgress2, nextHydratableInstance = null)) : current = null;
            if (null === current) throw throwOnHydrationMismatch(workInProgress2);
            isSuspenseInstanceFallback(current) ? workInProgress2.lanes = 32 : workInProgress2.lanes = 536870912;
            return null;
          }
          var nextPrimaryChildren = nextProps.children;
          nextProps = nextProps.fallback;
          if (showFallback)
            return reuseSuspenseHandlerOnStack(workInProgress2), showFallback = workInProgress2.mode, nextPrimaryChildren = mountWorkInProgressOffscreenFiber(
              { mode: "hidden", children: nextPrimaryChildren },
              showFallback
            ), nextProps = createFiberFromFragment(
              nextProps,
              showFallback,
              renderLanes2,
              null
            ), nextPrimaryChildren.return = workInProgress2, nextProps.return = workInProgress2, nextPrimaryChildren.sibling = nextProps, workInProgress2.child = nextPrimaryChildren, nextProps = workInProgress2.child, nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes2), nextProps.childLanes = getRemainingWorkInPrimaryTree(
              current,
              JSCompiler_temp,
              renderLanes2
            ), workInProgress2.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(null, nextProps);
          pushPrimaryTreeSuspenseHandler(workInProgress2);
          return mountSuspensePrimaryChildren(workInProgress2, nextPrimaryChildren);
        }
        var prevState = current.memoizedState;
        if (null !== prevState && (nextPrimaryChildren = prevState.dehydrated, null !== nextPrimaryChildren)) {
          if (didSuspend)
            workInProgress2.flags & 256 ? (pushPrimaryTreeSuspenseHandler(workInProgress2), workInProgress2.flags &= -257, workInProgress2 = retrySuspenseComponentWithoutHydrating(
              current,
              workInProgress2,
              renderLanes2
            )) : null !== workInProgress2.memoizedState ? (reuseSuspenseHandlerOnStack(workInProgress2), workInProgress2.child = current.child, workInProgress2.flags |= 128, workInProgress2 = null) : (reuseSuspenseHandlerOnStack(workInProgress2), nextPrimaryChildren = nextProps.fallback, showFallback = workInProgress2.mode, nextProps = mountWorkInProgressOffscreenFiber(
              { mode: "visible", children: nextProps.children },
              showFallback
            ), nextPrimaryChildren = createFiberFromFragment(
              nextPrimaryChildren,
              showFallback,
              renderLanes2,
              null
            ), nextPrimaryChildren.flags |= 2, nextProps.return = workInProgress2, nextPrimaryChildren.return = workInProgress2, nextProps.sibling = nextPrimaryChildren, workInProgress2.child = nextProps, reconcileChildFibers(
              workInProgress2,
              current.child,
              null,
              renderLanes2
            ), nextProps = workInProgress2.child, nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes2), nextProps.childLanes = getRemainingWorkInPrimaryTree(
              current,
              JSCompiler_temp,
              renderLanes2
            ), workInProgress2.memoizedState = SUSPENDED_MARKER, workInProgress2 = bailoutOffscreenComponent(null, nextProps));
          else if (pushPrimaryTreeSuspenseHandler(workInProgress2), isSuspenseInstanceFallback(nextPrimaryChildren)) {
            JSCompiler_temp = nextPrimaryChildren.nextSibling && nextPrimaryChildren.nextSibling.dataset;
            if (JSCompiler_temp) var digest = JSCompiler_temp.dgst;
            JSCompiler_temp = digest;
            nextProps = Error(formatProdErrorMessage(419));
            nextProps.stack = "";
            nextProps.digest = JSCompiler_temp;
            queueHydrationError({ value: nextProps, source: null, stack: null });
            workInProgress2 = retrySuspenseComponentWithoutHydrating(
              current,
              workInProgress2,
              renderLanes2
            );
          } else if (didReceiveUpdate || propagateParentContextChanges(current, workInProgress2, renderLanes2, false), JSCompiler_temp = 0 !== (renderLanes2 & current.childLanes), didReceiveUpdate || JSCompiler_temp) {
            JSCompiler_temp = workInProgressRoot;
            if (null !== JSCompiler_temp && (nextProps = getBumpedLaneForHydration(JSCompiler_temp, renderLanes2), 0 !== nextProps && nextProps !== prevState.retryLane))
              throw prevState.retryLane = nextProps, enqueueConcurrentRenderForLane(current, nextProps), scheduleUpdateOnFiber(JSCompiler_temp, current, nextProps), SelectiveHydrationException;
            isSuspenseInstancePending(nextPrimaryChildren) || renderDidSuspendDelayIfPossible();
            workInProgress2 = retrySuspenseComponentWithoutHydrating(
              current,
              workInProgress2,
              renderLanes2
            );
          } else
            isSuspenseInstancePending(nextPrimaryChildren) ? (workInProgress2.flags |= 192, workInProgress2.child = current.child, workInProgress2 = null) : (current = prevState.treeContext, nextHydratableInstance = getNextHydratable(
              nextPrimaryChildren.nextSibling
            ), hydrationParentFiber = workInProgress2, isHydrating = true, hydrationErrors = null, rootOrSingletonContext = false, null !== current && restoreSuspendedTreeContext(workInProgress2, current), workInProgress2 = mountSuspensePrimaryChildren(
              workInProgress2,
              nextProps.children
            ), workInProgress2.flags |= 4096);
          return workInProgress2;
        }
        if (showFallback)
          return reuseSuspenseHandlerOnStack(workInProgress2), nextPrimaryChildren = nextProps.fallback, showFallback = workInProgress2.mode, prevState = current.child, digest = prevState.sibling, nextProps = createWorkInProgress(prevState, {
            mode: "hidden",
            children: nextProps.children
          }), nextProps.subtreeFlags = prevState.subtreeFlags & 65011712, null !== digest ? nextPrimaryChildren = createWorkInProgress(
            digest,
            nextPrimaryChildren
          ) : (nextPrimaryChildren = createFiberFromFragment(
            nextPrimaryChildren,
            showFallback,
            renderLanes2,
            null
          ), nextPrimaryChildren.flags |= 2), nextPrimaryChildren.return = workInProgress2, nextProps.return = workInProgress2, nextProps.sibling = nextPrimaryChildren, workInProgress2.child = nextProps, bailoutOffscreenComponent(null, nextProps), nextProps = workInProgress2.child, nextPrimaryChildren = current.child.memoizedState, null === nextPrimaryChildren ? nextPrimaryChildren = mountSuspenseOffscreenState(renderLanes2) : (showFallback = nextPrimaryChildren.cachePool, null !== showFallback ? (prevState = CacheContext._currentValue, showFallback = showFallback.parent !== prevState ? { parent: prevState, pool: prevState } : showFallback) : showFallback = getSuspendedCache(), nextPrimaryChildren = {
            baseLanes: nextPrimaryChildren.baseLanes | renderLanes2,
            cachePool: showFallback
          }), nextProps.memoizedState = nextPrimaryChildren, nextProps.childLanes = getRemainingWorkInPrimaryTree(
            current,
            JSCompiler_temp,
            renderLanes2
          ), workInProgress2.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(current.child, nextProps);
        pushPrimaryTreeSuspenseHandler(workInProgress2);
        renderLanes2 = current.child;
        current = renderLanes2.sibling;
        renderLanes2 = createWorkInProgress(renderLanes2, {
          mode: "visible",
          children: nextProps.children
        });
        renderLanes2.return = workInProgress2;
        renderLanes2.sibling = null;
        null !== current && (JSCompiler_temp = workInProgress2.deletions, null === JSCompiler_temp ? (workInProgress2.deletions = [current], workInProgress2.flags |= 16) : JSCompiler_temp.push(current));
        workInProgress2.child = renderLanes2;
        workInProgress2.memoizedState = null;
        return renderLanes2;
      }
      function mountSuspensePrimaryChildren(workInProgress2, primaryChildren) {
        primaryChildren = mountWorkInProgressOffscreenFiber(
          { mode: "visible", children: primaryChildren },
          workInProgress2.mode
        );
        primaryChildren.return = workInProgress2;
        return workInProgress2.child = primaryChildren;
      }
      function mountWorkInProgressOffscreenFiber(offscreenProps, mode) {
        offscreenProps = createFiberImplClass(22, offscreenProps, null, mode);
        offscreenProps.lanes = 0;
        return offscreenProps;
      }
      function retrySuspenseComponentWithoutHydrating(current, workInProgress2, renderLanes2) {
        reconcileChildFibers(workInProgress2, current.child, null, renderLanes2);
        current = mountSuspensePrimaryChildren(
          workInProgress2,
          workInProgress2.pendingProps.children
        );
        current.flags |= 2;
        workInProgress2.memoizedState = null;
        return current;
      }
      function scheduleSuspenseWorkOnFiber(fiber, renderLanes2, propagationRoot) {
        fiber.lanes |= renderLanes2;
        var alternate = fiber.alternate;
        null !== alternate && (alternate.lanes |= renderLanes2);
        scheduleContextWorkOnParentPath(fiber.return, renderLanes2, propagationRoot);
      }
      function initSuspenseListRenderState(workInProgress2, isBackwards, tail, lastContentRow, tailMode, treeForkCount2) {
        var renderState = workInProgress2.memoizedState;
        null === renderState ? workInProgress2.memoizedState = {
          isBackwards,
          rendering: null,
          renderingStartTime: 0,
          last: lastContentRow,
          tail,
          tailMode,
          treeForkCount: treeForkCount2
        } : (renderState.isBackwards = isBackwards, renderState.rendering = null, renderState.renderingStartTime = 0, renderState.last = lastContentRow, renderState.tail = tail, renderState.tailMode = tailMode, renderState.treeForkCount = treeForkCount2);
      }
      function updateSuspenseListComponent(current, workInProgress2, renderLanes2) {
        var nextProps = workInProgress2.pendingProps, revealOrder = nextProps.revealOrder, tailMode = nextProps.tail;
        nextProps = nextProps.children;
        var suspenseContext = suspenseStackCursor.current, shouldForceFallback = 0 !== (suspenseContext & 2);
        shouldForceFallback ? (suspenseContext = suspenseContext & 1 | 2, workInProgress2.flags |= 128) : suspenseContext &= 1;
        push(suspenseStackCursor, suspenseContext);
        reconcileChildren(current, workInProgress2, nextProps, renderLanes2);
        nextProps = isHydrating ? treeForkCount : 0;
        if (!shouldForceFallback && null !== current && 0 !== (current.flags & 128))
          a: for (current = workInProgress2.child; null !== current; ) {
            if (13 === current.tag)
              null !== current.memoizedState && scheduleSuspenseWorkOnFiber(current, renderLanes2, workInProgress2);
            else if (19 === current.tag)
              scheduleSuspenseWorkOnFiber(current, renderLanes2, workInProgress2);
            else if (null !== current.child) {
              current.child.return = current;
              current = current.child;
              continue;
            }
            if (current === workInProgress2) break a;
            for (; null === current.sibling; ) {
              if (null === current.return || current.return === workInProgress2)
                break a;
              current = current.return;
            }
            current.sibling.return = current.return;
            current = current.sibling;
          }
        switch (revealOrder) {
          case "forwards":
            renderLanes2 = workInProgress2.child;
            for (revealOrder = null; null !== renderLanes2; )
              current = renderLanes2.alternate, null !== current && null === findFirstSuspended(current) && (revealOrder = renderLanes2), renderLanes2 = renderLanes2.sibling;
            renderLanes2 = revealOrder;
            null === renderLanes2 ? (revealOrder = workInProgress2.child, workInProgress2.child = null) : (revealOrder = renderLanes2.sibling, renderLanes2.sibling = null);
            initSuspenseListRenderState(
              workInProgress2,
              false,
              revealOrder,
              renderLanes2,
              tailMode,
              nextProps
            );
            break;
          case "backwards":
          case "unstable_legacy-backwards":
            renderLanes2 = null;
            revealOrder = workInProgress2.child;
            for (workInProgress2.child = null; null !== revealOrder; ) {
              current = revealOrder.alternate;
              if (null !== current && null === findFirstSuspended(current)) {
                workInProgress2.child = revealOrder;
                break;
              }
              current = revealOrder.sibling;
              revealOrder.sibling = renderLanes2;
              renderLanes2 = revealOrder;
              revealOrder = current;
            }
            initSuspenseListRenderState(
              workInProgress2,
              true,
              renderLanes2,
              null,
              tailMode,
              nextProps
            );
            break;
          case "together":
            initSuspenseListRenderState(
              workInProgress2,
              false,
              null,
              null,
              void 0,
              nextProps
            );
            break;
          default:
            workInProgress2.memoizedState = null;
        }
        return workInProgress2.child;
      }
      function bailoutOnAlreadyFinishedWork(current, workInProgress2, renderLanes2) {
        null !== current && (workInProgress2.dependencies = current.dependencies);
        workInProgressRootSkippedLanes |= workInProgress2.lanes;
        if (0 === (renderLanes2 & workInProgress2.childLanes))
          if (null !== current) {
            if (propagateParentContextChanges(
              current,
              workInProgress2,
              renderLanes2,
              false
            ), 0 === (renderLanes2 & workInProgress2.childLanes))
              return null;
          } else return null;
        if (null !== current && workInProgress2.child !== current.child)
          throw Error(formatProdErrorMessage(153));
        if (null !== workInProgress2.child) {
          current = workInProgress2.child;
          renderLanes2 = createWorkInProgress(current, current.pendingProps);
          workInProgress2.child = renderLanes2;
          for (renderLanes2.return = workInProgress2; null !== current.sibling; )
            current = current.sibling, renderLanes2 = renderLanes2.sibling = createWorkInProgress(current, current.pendingProps), renderLanes2.return = workInProgress2;
          renderLanes2.sibling = null;
        }
        return workInProgress2.child;
      }
      function checkScheduledUpdateOrContext(current, renderLanes2) {
        if (0 !== (current.lanes & renderLanes2)) return true;
        current = current.dependencies;
        return null !== current && checkIfContextChanged(current) ? true : false;
      }
      function attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress2, renderLanes2) {
        switch (workInProgress2.tag) {
          case 3:
            pushHostContainer(workInProgress2, workInProgress2.stateNode.containerInfo);
            pushProvider(workInProgress2, CacheContext, current.memoizedState.cache);
            resetHydrationState();
            break;
          case 27:
          case 5:
            pushHostContext(workInProgress2);
            break;
          case 4:
            pushHostContainer(workInProgress2, workInProgress2.stateNode.containerInfo);
            break;
          case 10:
            pushProvider(
              workInProgress2,
              workInProgress2.type,
              workInProgress2.memoizedProps.value
            );
            break;
          case 31:
            if (null !== workInProgress2.memoizedState)
              return workInProgress2.flags |= 128, pushDehydratedActivitySuspenseHandler(workInProgress2), null;
            break;
          case 13:
            var state$102 = workInProgress2.memoizedState;
            if (null !== state$102) {
              if (null !== state$102.dehydrated)
                return pushPrimaryTreeSuspenseHandler(workInProgress2), workInProgress2.flags |= 128, null;
              if (0 !== (renderLanes2 & workInProgress2.child.childLanes))
                return updateSuspenseComponent(current, workInProgress2, renderLanes2);
              pushPrimaryTreeSuspenseHandler(workInProgress2);
              current = bailoutOnAlreadyFinishedWork(
                current,
                workInProgress2,
                renderLanes2
              );
              return null !== current ? current.sibling : null;
            }
            pushPrimaryTreeSuspenseHandler(workInProgress2);
            break;
          case 19:
            var didSuspendBefore = 0 !== (current.flags & 128);
            state$102 = 0 !== (renderLanes2 & workInProgress2.childLanes);
            state$102 || (propagateParentContextChanges(
              current,
              workInProgress2,
              renderLanes2,
              false
            ), state$102 = 0 !== (renderLanes2 & workInProgress2.childLanes));
            if (didSuspendBefore) {
              if (state$102)
                return updateSuspenseListComponent(
                  current,
                  workInProgress2,
                  renderLanes2
                );
              workInProgress2.flags |= 128;
            }
            didSuspendBefore = workInProgress2.memoizedState;
            null !== didSuspendBefore && (didSuspendBefore.rendering = null, didSuspendBefore.tail = null, didSuspendBefore.lastEffect = null);
            push(suspenseStackCursor, suspenseStackCursor.current);
            if (state$102) break;
            else return null;
          case 22:
            return workInProgress2.lanes = 0, updateOffscreenComponent(
              current,
              workInProgress2,
              renderLanes2,
              workInProgress2.pendingProps
            );
          case 24:
            pushProvider(workInProgress2, CacheContext, current.memoizedState.cache);
        }
        return bailoutOnAlreadyFinishedWork(current, workInProgress2, renderLanes2);
      }
      function beginWork(current, workInProgress2, renderLanes2) {
        if (null !== current)
          if (current.memoizedProps !== workInProgress2.pendingProps)
            didReceiveUpdate = true;
          else {
            if (!checkScheduledUpdateOrContext(current, renderLanes2) && 0 === (workInProgress2.flags & 128))
              return didReceiveUpdate = false, attemptEarlyBailoutIfNoScheduledUpdate(
                current,
                workInProgress2,
                renderLanes2
              );
            didReceiveUpdate = 0 !== (current.flags & 131072) ? true : false;
          }
        else
          didReceiveUpdate = false, isHydrating && 0 !== (workInProgress2.flags & 1048576) && pushTreeId(workInProgress2, treeForkCount, workInProgress2.index);
        workInProgress2.lanes = 0;
        switch (workInProgress2.tag) {
          case 16:
            a: {
              var props = workInProgress2.pendingProps;
              current = resolveLazy(workInProgress2.elementType);
              workInProgress2.type = current;
              if ("function" === typeof current)
                shouldConstruct(current) ? (props = resolveClassComponentProps(current, props), workInProgress2.tag = 1, workInProgress2 = updateClassComponent(
                  null,
                  workInProgress2,
                  current,
                  props,
                  renderLanes2
                )) : (workInProgress2.tag = 0, workInProgress2 = updateFunctionComponent(
                  null,
                  workInProgress2,
                  current,
                  props,
                  renderLanes2
                ));
              else {
                if (void 0 !== current && null !== current) {
                  var $$typeof = current.$$typeof;
                  if ($$typeof === REACT_FORWARD_REF_TYPE) {
                    workInProgress2.tag = 11;
                    workInProgress2 = updateForwardRef(
                      null,
                      workInProgress2,
                      current,
                      props,
                      renderLanes2
                    );
                    break a;
                  } else if ($$typeof === REACT_MEMO_TYPE) {
                    workInProgress2.tag = 14;
                    workInProgress2 = updateMemoComponent(
                      null,
                      workInProgress2,
                      current,
                      props,
                      renderLanes2
                    );
                    break a;
                  }
                }
                workInProgress2 = getComponentNameFromType(current) || current;
                throw Error(formatProdErrorMessage(306, workInProgress2, ""));
              }
            }
            return workInProgress2;
          case 0:
            return updateFunctionComponent(
              current,
              workInProgress2,
              workInProgress2.type,
              workInProgress2.pendingProps,
              renderLanes2
            );
          case 1:
            return props = workInProgress2.type, $$typeof = resolveClassComponentProps(
              props,
              workInProgress2.pendingProps
            ), updateClassComponent(
              current,
              workInProgress2,
              props,
              $$typeof,
              renderLanes2
            );
          case 3:
            a: {
              pushHostContainer(
                workInProgress2,
                workInProgress2.stateNode.containerInfo
              );
              if (null === current) throw Error(formatProdErrorMessage(387));
              props = workInProgress2.pendingProps;
              var prevState = workInProgress2.memoizedState;
              $$typeof = prevState.element;
              cloneUpdateQueue(current, workInProgress2);
              processUpdateQueue(workInProgress2, props, null, renderLanes2);
              var nextState = workInProgress2.memoizedState;
              props = nextState.cache;
              pushProvider(workInProgress2, CacheContext, props);
              props !== prevState.cache && propagateContextChanges(
                workInProgress2,
                [CacheContext],
                renderLanes2,
                true
              );
              suspendIfUpdateReadFromEntangledAsyncAction();
              props = nextState.element;
              if (prevState.isDehydrated)
                if (prevState = {
                  element: props,
                  isDehydrated: false,
                  cache: nextState.cache
                }, workInProgress2.updateQueue.baseState = prevState, workInProgress2.memoizedState = prevState, workInProgress2.flags & 256) {
                  workInProgress2 = mountHostRootWithoutHydrating(
                    current,
                    workInProgress2,
                    props,
                    renderLanes2
                  );
                  break a;
                } else if (props !== $$typeof) {
                  $$typeof = createCapturedValueAtFiber(
                    Error(formatProdErrorMessage(424)),
                    workInProgress2
                  );
                  queueHydrationError($$typeof);
                  workInProgress2 = mountHostRootWithoutHydrating(
                    current,
                    workInProgress2,
                    props,
                    renderLanes2
                  );
                  break a;
                } else {
                  current = workInProgress2.stateNode.containerInfo;
                  switch (current.nodeType) {
                    case 9:
                      current = current.body;
                      break;
                    default:
                      current = "HTML" === current.nodeName ? current.ownerDocument.body : current;
                  }
                  nextHydratableInstance = getNextHydratable(current.firstChild);
                  hydrationParentFiber = workInProgress2;
                  isHydrating = true;
                  hydrationErrors = null;
                  rootOrSingletonContext = true;
                  renderLanes2 = mountChildFibers(
                    workInProgress2,
                    null,
                    props,
                    renderLanes2
                  );
                  for (workInProgress2.child = renderLanes2; renderLanes2; )
                    renderLanes2.flags = renderLanes2.flags & -3 | 4096, renderLanes2 = renderLanes2.sibling;
                }
              else {
                resetHydrationState();
                if (props === $$typeof) {
                  workInProgress2 = bailoutOnAlreadyFinishedWork(
                    current,
                    workInProgress2,
                    renderLanes2
                  );
                  break a;
                }
                reconcileChildren(current, workInProgress2, props, renderLanes2);
              }
              workInProgress2 = workInProgress2.child;
            }
            return workInProgress2;
          case 26:
            return markRef(current, workInProgress2), null === current ? (renderLanes2 = getResource(
              workInProgress2.type,
              null,
              workInProgress2.pendingProps,
              null
            )) ? workInProgress2.memoizedState = renderLanes2 : isHydrating || (renderLanes2 = workInProgress2.type, current = workInProgress2.pendingProps, props = getOwnerDocumentFromRootContainer(
              rootInstanceStackCursor.current
            ).createElement(renderLanes2), props[internalInstanceKey] = workInProgress2, props[internalPropsKey] = current, setInitialProperties(props, renderLanes2, current), markNodeAsHoistable(props), workInProgress2.stateNode = props) : workInProgress2.memoizedState = getResource(
              workInProgress2.type,
              current.memoizedProps,
              workInProgress2.pendingProps,
              current.memoizedState
            ), null;
          case 27:
            return pushHostContext(workInProgress2), null === current && isHydrating && (props = workInProgress2.stateNode = resolveSingletonInstance(
              workInProgress2.type,
              workInProgress2.pendingProps,
              rootInstanceStackCursor.current
            ), hydrationParentFiber = workInProgress2, rootOrSingletonContext = true, $$typeof = nextHydratableInstance, isSingletonScope(workInProgress2.type) ? (previousHydratableOnEnteringScopedSingleton = $$typeof, nextHydratableInstance = getNextHydratable(props.firstChild)) : nextHydratableInstance = $$typeof), reconcileChildren(
              current,
              workInProgress2,
              workInProgress2.pendingProps.children,
              renderLanes2
            ), markRef(current, workInProgress2), null === current && (workInProgress2.flags |= 4194304), workInProgress2.child;
          case 5:
            if (null === current && isHydrating) {
              if ($$typeof = props = nextHydratableInstance)
                props = canHydrateInstance(
                  props,
                  workInProgress2.type,
                  workInProgress2.pendingProps,
                  rootOrSingletonContext
                ), null !== props ? (workInProgress2.stateNode = props, hydrationParentFiber = workInProgress2, nextHydratableInstance = getNextHydratable(props.firstChild), rootOrSingletonContext = false, $$typeof = true) : $$typeof = false;
              $$typeof || throwOnHydrationMismatch(workInProgress2);
            }
            pushHostContext(workInProgress2);
            $$typeof = workInProgress2.type;
            prevState = workInProgress2.pendingProps;
            nextState = null !== current ? current.memoizedProps : null;
            props = prevState.children;
            shouldSetTextContent($$typeof, prevState) ? props = null : null !== nextState && shouldSetTextContent($$typeof, nextState) && (workInProgress2.flags |= 32);
            null !== workInProgress2.memoizedState && ($$typeof = renderWithHooks(
              current,
              workInProgress2,
              TransitionAwareHostComponent,
              null,
              null,
              renderLanes2
            ), HostTransitionContext._currentValue = $$typeof);
            markRef(current, workInProgress2);
            reconcileChildren(current, workInProgress2, props, renderLanes2);
            return workInProgress2.child;
          case 6:
            if (null === current && isHydrating) {
              if (current = renderLanes2 = nextHydratableInstance)
                renderLanes2 = canHydrateTextInstance(
                  renderLanes2,
                  workInProgress2.pendingProps,
                  rootOrSingletonContext
                ), null !== renderLanes2 ? (workInProgress2.stateNode = renderLanes2, hydrationParentFiber = workInProgress2, nextHydratableInstance = null, current = true) : current = false;
              current || throwOnHydrationMismatch(workInProgress2);
            }
            return null;
          case 13:
            return updateSuspenseComponent(current, workInProgress2, renderLanes2);
          case 4:
            return pushHostContainer(
              workInProgress2,
              workInProgress2.stateNode.containerInfo
            ), props = workInProgress2.pendingProps, null === current ? workInProgress2.child = reconcileChildFibers(
              workInProgress2,
              null,
              props,
              renderLanes2
            ) : reconcileChildren(current, workInProgress2, props, renderLanes2), workInProgress2.child;
          case 11:
            return updateForwardRef(
              current,
              workInProgress2,
              workInProgress2.type,
              workInProgress2.pendingProps,
              renderLanes2
            );
          case 7:
            return reconcileChildren(
              current,
              workInProgress2,
              workInProgress2.pendingProps,
              renderLanes2
            ), workInProgress2.child;
          case 8:
            return reconcileChildren(
              current,
              workInProgress2,
              workInProgress2.pendingProps.children,
              renderLanes2
            ), workInProgress2.child;
          case 12:
            return reconcileChildren(
              current,
              workInProgress2,
              workInProgress2.pendingProps.children,
              renderLanes2
            ), workInProgress2.child;
          case 10:
            return props = workInProgress2.pendingProps, pushProvider(workInProgress2, workInProgress2.type, props.value), reconcileChildren(current, workInProgress2, props.children, renderLanes2), workInProgress2.child;
          case 9:
            return $$typeof = workInProgress2.type._context, props = workInProgress2.pendingProps.children, prepareToReadContext(workInProgress2), $$typeof = readContext($$typeof), props = props($$typeof), workInProgress2.flags |= 1, reconcileChildren(current, workInProgress2, props, renderLanes2), workInProgress2.child;
          case 14:
            return updateMemoComponent(
              current,
              workInProgress2,
              workInProgress2.type,
              workInProgress2.pendingProps,
              renderLanes2
            );
          case 15:
            return updateSimpleMemoComponent(
              current,
              workInProgress2,
              workInProgress2.type,
              workInProgress2.pendingProps,
              renderLanes2
            );
          case 19:
            return updateSuspenseListComponent(current, workInProgress2, renderLanes2);
          case 31:
            return updateActivityComponent(current, workInProgress2, renderLanes2);
          case 22:
            return updateOffscreenComponent(
              current,
              workInProgress2,
              renderLanes2,
              workInProgress2.pendingProps
            );
          case 24:
            return prepareToReadContext(workInProgress2), props = readContext(CacheContext), null === current ? ($$typeof = peekCacheFromPool(), null === $$typeof && ($$typeof = workInProgressRoot, prevState = createCache(), $$typeof.pooledCache = prevState, prevState.refCount++, null !== prevState && ($$typeof.pooledCacheLanes |= renderLanes2), $$typeof = prevState), workInProgress2.memoizedState = { parent: props, cache: $$typeof }, initializeUpdateQueue(workInProgress2), pushProvider(workInProgress2, CacheContext, $$typeof)) : (0 !== (current.lanes & renderLanes2) && (cloneUpdateQueue(current, workInProgress2), processUpdateQueue(workInProgress2, null, null, renderLanes2), suspendIfUpdateReadFromEntangledAsyncAction()), $$typeof = current.memoizedState, prevState = workInProgress2.memoizedState, $$typeof.parent !== props ? ($$typeof = { parent: props, cache: props }, workInProgress2.memoizedState = $$typeof, 0 === workInProgress2.lanes && (workInProgress2.memoizedState = workInProgress2.updateQueue.baseState = $$typeof), pushProvider(workInProgress2, CacheContext, props)) : (props = prevState.cache, pushProvider(workInProgress2, CacheContext, props), props !== $$typeof.cache && propagateContextChanges(
              workInProgress2,
              [CacheContext],
              renderLanes2,
              true
            ))), reconcileChildren(
              current,
              workInProgress2,
              workInProgress2.pendingProps.children,
              renderLanes2
            ), workInProgress2.child;
          case 29:
            throw workInProgress2.pendingProps;
        }
        throw Error(formatProdErrorMessage(156, workInProgress2.tag));
      }
      function markUpdate(workInProgress2) {
        workInProgress2.flags |= 4;
      }
      function preloadInstanceAndSuspendIfNeeded(workInProgress2, type, oldProps, newProps, renderLanes2) {
        if (type = 0 !== (workInProgress2.mode & 32)) type = false;
        if (type) {
          if (workInProgress2.flags |= 16777216, (renderLanes2 & 335544128) === renderLanes2)
            if (workInProgress2.stateNode.complete) workInProgress2.flags |= 8192;
            else if (shouldRemainOnPreviousScreen()) workInProgress2.flags |= 8192;
            else
              throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
        } else workInProgress2.flags &= -16777217;
      }
      function preloadResourceAndSuspendIfNeeded(workInProgress2, resource) {
        if ("stylesheet" !== resource.type || 0 !== (resource.state.loading & 4))
          workInProgress2.flags &= -16777217;
        else if (workInProgress2.flags |= 16777216, !preloadResource(resource))
          if (shouldRemainOnPreviousScreen()) workInProgress2.flags |= 8192;
          else
            throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
      }
      function scheduleRetryEffect(workInProgress2, retryQueue) {
        null !== retryQueue && (workInProgress2.flags |= 4);
        workInProgress2.flags & 16384 && (retryQueue = 22 !== workInProgress2.tag ? claimNextRetryLane() : 536870912, workInProgress2.lanes |= retryQueue, workInProgressSuspendedRetryLanes |= retryQueue);
      }
      function cutOffTailIfNeeded(renderState, hasRenderedATailFallback) {
        if (!isHydrating)
          switch (renderState.tailMode) {
            case "hidden":
              hasRenderedATailFallback = renderState.tail;
              for (var lastTailNode = null; null !== hasRenderedATailFallback; )
                null !== hasRenderedATailFallback.alternate && (lastTailNode = hasRenderedATailFallback), hasRenderedATailFallback = hasRenderedATailFallback.sibling;
              null === lastTailNode ? renderState.tail = null : lastTailNode.sibling = null;
              break;
            case "collapsed":
              lastTailNode = renderState.tail;
              for (var lastTailNode$106 = null; null !== lastTailNode; )
                null !== lastTailNode.alternate && (lastTailNode$106 = lastTailNode), lastTailNode = lastTailNode.sibling;
              null === lastTailNode$106 ? hasRenderedATailFallback || null === renderState.tail ? renderState.tail = null : renderState.tail.sibling = null : lastTailNode$106.sibling = null;
          }
      }
      function bubbleProperties(completedWork) {
        var didBailout = null !== completedWork.alternate && completedWork.alternate.child === completedWork.child, newChildLanes = 0, subtreeFlags = 0;
        if (didBailout)
          for (var child$107 = completedWork.child; null !== child$107; )
            newChildLanes |= child$107.lanes | child$107.childLanes, subtreeFlags |= child$107.subtreeFlags & 65011712, subtreeFlags |= child$107.flags & 65011712, child$107.return = completedWork, child$107 = child$107.sibling;
        else
          for (child$107 = completedWork.child; null !== child$107; )
            newChildLanes |= child$107.lanes | child$107.childLanes, subtreeFlags |= child$107.subtreeFlags, subtreeFlags |= child$107.flags, child$107.return = completedWork, child$107 = child$107.sibling;
        completedWork.subtreeFlags |= subtreeFlags;
        completedWork.childLanes = newChildLanes;
        return didBailout;
      }
      function completeWork(current, workInProgress2, renderLanes2) {
        var newProps = workInProgress2.pendingProps;
        popTreeContext(workInProgress2);
        switch (workInProgress2.tag) {
          case 16:
          case 15:
          case 0:
          case 11:
          case 7:
          case 8:
          case 12:
          case 9:
          case 14:
            return bubbleProperties(workInProgress2), null;
          case 1:
            return bubbleProperties(workInProgress2), null;
          case 3:
            renderLanes2 = workInProgress2.stateNode;
            newProps = null;
            null !== current && (newProps = current.memoizedState.cache);
            workInProgress2.memoizedState.cache !== newProps && (workInProgress2.flags |= 2048);
            popProvider(CacheContext);
            popHostContainer();
            renderLanes2.pendingContext && (renderLanes2.context = renderLanes2.pendingContext, renderLanes2.pendingContext = null);
            if (null === current || null === current.child)
              popHydrationState(workInProgress2) ? markUpdate(workInProgress2) : null === current || current.memoizedState.isDehydrated && 0 === (workInProgress2.flags & 256) || (workInProgress2.flags |= 1024, upgradeHydrationErrorsToRecoverable());
            bubbleProperties(workInProgress2);
            return null;
          case 26:
            var type = workInProgress2.type, nextResource = workInProgress2.memoizedState;
            null === current ? (markUpdate(workInProgress2), null !== nextResource ? (bubbleProperties(workInProgress2), preloadResourceAndSuspendIfNeeded(workInProgress2, nextResource)) : (bubbleProperties(workInProgress2), preloadInstanceAndSuspendIfNeeded(
              workInProgress2,
              type,
              null,
              newProps,
              renderLanes2
            ))) : nextResource ? nextResource !== current.memoizedState ? (markUpdate(workInProgress2), bubbleProperties(workInProgress2), preloadResourceAndSuspendIfNeeded(workInProgress2, nextResource)) : (bubbleProperties(workInProgress2), workInProgress2.flags &= -16777217) : (current = current.memoizedProps, current !== newProps && markUpdate(workInProgress2), bubbleProperties(workInProgress2), preloadInstanceAndSuspendIfNeeded(
              workInProgress2,
              type,
              current,
              newProps,
              renderLanes2
            ));
            return null;
          case 27:
            popHostContext(workInProgress2);
            renderLanes2 = rootInstanceStackCursor.current;
            type = workInProgress2.type;
            if (null !== current && null != workInProgress2.stateNode)
              current.memoizedProps !== newProps && markUpdate(workInProgress2);
            else {
              if (!newProps) {
                if (null === workInProgress2.stateNode)
                  throw Error(formatProdErrorMessage(166));
                bubbleProperties(workInProgress2);
                return null;
              }
              current = contextStackCursor.current;
              popHydrationState(workInProgress2) ? prepareToHydrateHostInstance(workInProgress2, current) : (current = resolveSingletonInstance(type, newProps, renderLanes2), workInProgress2.stateNode = current, markUpdate(workInProgress2));
            }
            bubbleProperties(workInProgress2);
            return null;
          case 5:
            popHostContext(workInProgress2);
            type = workInProgress2.type;
            if (null !== current && null != workInProgress2.stateNode)
              current.memoizedProps !== newProps && markUpdate(workInProgress2);
            else {
              if (!newProps) {
                if (null === workInProgress2.stateNode)
                  throw Error(formatProdErrorMessage(166));
                bubbleProperties(workInProgress2);
                return null;
              }
              nextResource = contextStackCursor.current;
              if (popHydrationState(workInProgress2))
                prepareToHydrateHostInstance(workInProgress2, nextResource);
              else {
                var ownerDocument = getOwnerDocumentFromRootContainer(
                  rootInstanceStackCursor.current
                );
                switch (nextResource) {
                  case 1:
                    nextResource = ownerDocument.createElementNS(
                      "http://www.w3.org/2000/svg",
                      type
                    );
                    break;
                  case 2:
                    nextResource = ownerDocument.createElementNS(
                      "http://www.w3.org/1998/Math/MathML",
                      type
                    );
                    break;
                  default:
                    switch (type) {
                      case "svg":
                        nextResource = ownerDocument.createElementNS(
                          "http://www.w3.org/2000/svg",
                          type
                        );
                        break;
                      case "math":
                        nextResource = ownerDocument.createElementNS(
                          "http://www.w3.org/1998/Math/MathML",
                          type
                        );
                        break;
                      case "script":
                        nextResource = ownerDocument.createElement("div");
                        nextResource.innerHTML = "<script><\/script>";
                        nextResource = nextResource.removeChild(
                          nextResource.firstChild
                        );
                        break;
                      case "select":
                        nextResource = "string" === typeof newProps.is ? ownerDocument.createElement("select", {
                          is: newProps.is
                        }) : ownerDocument.createElement("select");
                        newProps.multiple ? nextResource.multiple = true : newProps.size && (nextResource.size = newProps.size);
                        break;
                      default:
                        nextResource = "string" === typeof newProps.is ? ownerDocument.createElement(type, { is: newProps.is }) : ownerDocument.createElement(type);
                    }
                }
                nextResource[internalInstanceKey] = workInProgress2;
                nextResource[internalPropsKey] = newProps;
                a: for (ownerDocument = workInProgress2.child; null !== ownerDocument; ) {
                  if (5 === ownerDocument.tag || 6 === ownerDocument.tag)
                    nextResource.appendChild(ownerDocument.stateNode);
                  else if (4 !== ownerDocument.tag && 27 !== ownerDocument.tag && null !== ownerDocument.child) {
                    ownerDocument.child.return = ownerDocument;
                    ownerDocument = ownerDocument.child;
                    continue;
                  }
                  if (ownerDocument === workInProgress2) break a;
                  for (; null === ownerDocument.sibling; ) {
                    if (null === ownerDocument.return || ownerDocument.return === workInProgress2)
                      break a;
                    ownerDocument = ownerDocument.return;
                  }
                  ownerDocument.sibling.return = ownerDocument.return;
                  ownerDocument = ownerDocument.sibling;
                }
                workInProgress2.stateNode = nextResource;
                a: switch (setInitialProperties(nextResource, type, newProps), type) {
                  case "button":
                  case "input":
                  case "select":
                  case "textarea":
                    newProps = !!newProps.autoFocus;
                    break a;
                  case "img":
                    newProps = true;
                    break a;
                  default:
                    newProps = false;
                }
                newProps && markUpdate(workInProgress2);
              }
            }
            bubbleProperties(workInProgress2);
            preloadInstanceAndSuspendIfNeeded(
              workInProgress2,
              workInProgress2.type,
              null === current ? null : current.memoizedProps,
              workInProgress2.pendingProps,
              renderLanes2
            );
            return null;
          case 6:
            if (current && null != workInProgress2.stateNode)
              current.memoizedProps !== newProps && markUpdate(workInProgress2);
            else {
              if ("string" !== typeof newProps && null === workInProgress2.stateNode)
                throw Error(formatProdErrorMessage(166));
              current = rootInstanceStackCursor.current;
              if (popHydrationState(workInProgress2)) {
                current = workInProgress2.stateNode;
                renderLanes2 = workInProgress2.memoizedProps;
                newProps = null;
                type = hydrationParentFiber;
                if (null !== type)
                  switch (type.tag) {
                    case 27:
                    case 5:
                      newProps = type.memoizedProps;
                  }
                current[internalInstanceKey] = workInProgress2;
                current = current.nodeValue === renderLanes2 || null !== newProps && true === newProps.suppressHydrationWarning || checkForUnmatchedText(current.nodeValue, renderLanes2) ? true : false;
                current || throwOnHydrationMismatch(workInProgress2, true);
              } else
                current = getOwnerDocumentFromRootContainer(current).createTextNode(
                  newProps
                ), current[internalInstanceKey] = workInProgress2, workInProgress2.stateNode = current;
            }
            bubbleProperties(workInProgress2);
            return null;
          case 31:
            renderLanes2 = workInProgress2.memoizedState;
            if (null === current || null !== current.memoizedState) {
              newProps = popHydrationState(workInProgress2);
              if (null !== renderLanes2) {
                if (null === current) {
                  if (!newProps) throw Error(formatProdErrorMessage(318));
                  current = workInProgress2.memoizedState;
                  current = null !== current ? current.dehydrated : null;
                  if (!current) throw Error(formatProdErrorMessage(557));
                  current[internalInstanceKey] = workInProgress2;
                } else
                  resetHydrationState(), 0 === (workInProgress2.flags & 128) && (workInProgress2.memoizedState = null), workInProgress2.flags |= 4;
                bubbleProperties(workInProgress2);
                current = false;
              } else
                renderLanes2 = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = renderLanes2), current = true;
              if (!current) {
                if (workInProgress2.flags & 256)
                  return popSuspenseHandler(workInProgress2), workInProgress2;
                popSuspenseHandler(workInProgress2);
                return null;
              }
              if (0 !== (workInProgress2.flags & 128))
                throw Error(formatProdErrorMessage(558));
            }
            bubbleProperties(workInProgress2);
            return null;
          case 13:
            newProps = workInProgress2.memoizedState;
            if (null === current || null !== current.memoizedState && null !== current.memoizedState.dehydrated) {
              type = popHydrationState(workInProgress2);
              if (null !== newProps && null !== newProps.dehydrated) {
                if (null === current) {
                  if (!type) throw Error(formatProdErrorMessage(318));
                  type = workInProgress2.memoizedState;
                  type = null !== type ? type.dehydrated : null;
                  if (!type) throw Error(formatProdErrorMessage(317));
                  type[internalInstanceKey] = workInProgress2;
                } else
                  resetHydrationState(), 0 === (workInProgress2.flags & 128) && (workInProgress2.memoizedState = null), workInProgress2.flags |= 4;
                bubbleProperties(workInProgress2);
                type = false;
              } else
                type = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = type), type = true;
              if (!type) {
                if (workInProgress2.flags & 256)
                  return popSuspenseHandler(workInProgress2), workInProgress2;
                popSuspenseHandler(workInProgress2);
                return null;
              }
            }
            popSuspenseHandler(workInProgress2);
            if (0 !== (workInProgress2.flags & 128))
              return workInProgress2.lanes = renderLanes2, workInProgress2;
            renderLanes2 = null !== newProps;
            current = null !== current && null !== current.memoizedState;
            renderLanes2 && (newProps = workInProgress2.child, type = null, null !== newProps.alternate && null !== newProps.alternate.memoizedState && null !== newProps.alternate.memoizedState.cachePool && (type = newProps.alternate.memoizedState.cachePool.pool), nextResource = null, null !== newProps.memoizedState && null !== newProps.memoizedState.cachePool && (nextResource = newProps.memoizedState.cachePool.pool), nextResource !== type && (newProps.flags |= 2048));
            renderLanes2 !== current && renderLanes2 && (workInProgress2.child.flags |= 8192);
            scheduleRetryEffect(workInProgress2, workInProgress2.updateQueue);
            bubbleProperties(workInProgress2);
            return null;
          case 4:
            return popHostContainer(), null === current && listenToAllSupportedEvents(workInProgress2.stateNode.containerInfo), bubbleProperties(workInProgress2), null;
          case 10:
            return popProvider(workInProgress2.type), bubbleProperties(workInProgress2), null;
          case 19:
            pop(suspenseStackCursor);
            newProps = workInProgress2.memoizedState;
            if (null === newProps) return bubbleProperties(workInProgress2), null;
            type = 0 !== (workInProgress2.flags & 128);
            nextResource = newProps.rendering;
            if (null === nextResource)
              if (type) cutOffTailIfNeeded(newProps, false);
              else {
                if (0 !== workInProgressRootExitStatus || null !== current && 0 !== (current.flags & 128))
                  for (current = workInProgress2.child; null !== current; ) {
                    nextResource = findFirstSuspended(current);
                    if (null !== nextResource) {
                      workInProgress2.flags |= 128;
                      cutOffTailIfNeeded(newProps, false);
                      current = nextResource.updateQueue;
                      workInProgress2.updateQueue = current;
                      scheduleRetryEffect(workInProgress2, current);
                      workInProgress2.subtreeFlags = 0;
                      current = renderLanes2;
                      for (renderLanes2 = workInProgress2.child; null !== renderLanes2; )
                        resetWorkInProgress(renderLanes2, current), renderLanes2 = renderLanes2.sibling;
                      push(
                        suspenseStackCursor,
                        suspenseStackCursor.current & 1 | 2
                      );
                      isHydrating && pushTreeFork(workInProgress2, newProps.treeForkCount);
                      return workInProgress2.child;
                    }
                    current = current.sibling;
                  }
                null !== newProps.tail && now() > workInProgressRootRenderTargetTime && (workInProgress2.flags |= 128, type = true, cutOffTailIfNeeded(newProps, false), workInProgress2.lanes = 4194304);
              }
            else {
              if (!type)
                if (current = findFirstSuspended(nextResource), null !== current) {
                  if (workInProgress2.flags |= 128, type = true, current = current.updateQueue, workInProgress2.updateQueue = current, scheduleRetryEffect(workInProgress2, current), cutOffTailIfNeeded(newProps, true), null === newProps.tail && "hidden" === newProps.tailMode && !nextResource.alternate && !isHydrating)
                    return bubbleProperties(workInProgress2), null;
                } else
                  2 * now() - newProps.renderingStartTime > workInProgressRootRenderTargetTime && 536870912 !== renderLanes2 && (workInProgress2.flags |= 128, type = true, cutOffTailIfNeeded(newProps, false), workInProgress2.lanes = 4194304);
              newProps.isBackwards ? (nextResource.sibling = workInProgress2.child, workInProgress2.child = nextResource) : (current = newProps.last, null !== current ? current.sibling = nextResource : workInProgress2.child = nextResource, newProps.last = nextResource);
            }
            if (null !== newProps.tail)
              return current = newProps.tail, newProps.rendering = current, newProps.tail = current.sibling, newProps.renderingStartTime = now(), current.sibling = null, renderLanes2 = suspenseStackCursor.current, push(
                suspenseStackCursor,
                type ? renderLanes2 & 1 | 2 : renderLanes2 & 1
              ), isHydrating && pushTreeFork(workInProgress2, newProps.treeForkCount), current;
            bubbleProperties(workInProgress2);
            return null;
          case 22:
          case 23:
            return popSuspenseHandler(workInProgress2), popHiddenContext(), newProps = null !== workInProgress2.memoizedState, null !== current ? null !== current.memoizedState !== newProps && (workInProgress2.flags |= 8192) : newProps && (workInProgress2.flags |= 8192), newProps ? 0 !== (renderLanes2 & 536870912) && 0 === (workInProgress2.flags & 128) && (bubbleProperties(workInProgress2), workInProgress2.subtreeFlags & 6 && (workInProgress2.flags |= 8192)) : bubbleProperties(workInProgress2), renderLanes2 = workInProgress2.updateQueue, null !== renderLanes2 && scheduleRetryEffect(workInProgress2, renderLanes2.retryQueue), renderLanes2 = null, null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (renderLanes2 = current.memoizedState.cachePool.pool), newProps = null, null !== workInProgress2.memoizedState && null !== workInProgress2.memoizedState.cachePool && (newProps = workInProgress2.memoizedState.cachePool.pool), newProps !== renderLanes2 && (workInProgress2.flags |= 2048), null !== current && pop(resumedCache), null;
          case 24:
            return renderLanes2 = null, null !== current && (renderLanes2 = current.memoizedState.cache), workInProgress2.memoizedState.cache !== renderLanes2 && (workInProgress2.flags |= 2048), popProvider(CacheContext), bubbleProperties(workInProgress2), null;
          case 25:
            return null;
          case 30:
            return null;
        }
        throw Error(formatProdErrorMessage(156, workInProgress2.tag));
      }
      function unwindWork(current, workInProgress2) {
        popTreeContext(workInProgress2);
        switch (workInProgress2.tag) {
          case 1:
            return current = workInProgress2.flags, current & 65536 ? (workInProgress2.flags = current & -65537 | 128, workInProgress2) : null;
          case 3:
            return popProvider(CacheContext), popHostContainer(), current = workInProgress2.flags, 0 !== (current & 65536) && 0 === (current & 128) ? (workInProgress2.flags = current & -65537 | 128, workInProgress2) : null;
          case 26:
          case 27:
          case 5:
            return popHostContext(workInProgress2), null;
          case 31:
            if (null !== workInProgress2.memoizedState) {
              popSuspenseHandler(workInProgress2);
              if (null === workInProgress2.alternate)
                throw Error(formatProdErrorMessage(340));
              resetHydrationState();
            }
            current = workInProgress2.flags;
            return current & 65536 ? (workInProgress2.flags = current & -65537 | 128, workInProgress2) : null;
          case 13:
            popSuspenseHandler(workInProgress2);
            current = workInProgress2.memoizedState;
            if (null !== current && null !== current.dehydrated) {
              if (null === workInProgress2.alternate)
                throw Error(formatProdErrorMessage(340));
              resetHydrationState();
            }
            current = workInProgress2.flags;
            return current & 65536 ? (workInProgress2.flags = current & -65537 | 128, workInProgress2) : null;
          case 19:
            return pop(suspenseStackCursor), null;
          case 4:
            return popHostContainer(), null;
          case 10:
            return popProvider(workInProgress2.type), null;
          case 22:
          case 23:
            return popSuspenseHandler(workInProgress2), popHiddenContext(), null !== current && pop(resumedCache), current = workInProgress2.flags, current & 65536 ? (workInProgress2.flags = current & -65537 | 128, workInProgress2) : null;
          case 24:
            return popProvider(CacheContext), null;
          case 25:
            return null;
          default:
            return null;
        }
      }
      function unwindInterruptedWork(current, interruptedWork) {
        popTreeContext(interruptedWork);
        switch (interruptedWork.tag) {
          case 3:
            popProvider(CacheContext);
            popHostContainer();
            break;
          case 26:
          case 27:
          case 5:
            popHostContext(interruptedWork);
            break;
          case 4:
            popHostContainer();
            break;
          case 31:
            null !== interruptedWork.memoizedState && popSuspenseHandler(interruptedWork);
            break;
          case 13:
            popSuspenseHandler(interruptedWork);
            break;
          case 19:
            pop(suspenseStackCursor);
            break;
          case 10:
            popProvider(interruptedWork.type);
            break;
          case 22:
          case 23:
            popSuspenseHandler(interruptedWork);
            popHiddenContext();
            null !== current && pop(resumedCache);
            break;
          case 24:
            popProvider(CacheContext);
        }
      }
      function commitHookEffectListMount(flags, finishedWork) {
        try {
          var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
          if (null !== lastEffect) {
            var firstEffect = lastEffect.next;
            updateQueue = firstEffect;
            do {
              if ((updateQueue.tag & flags) === flags) {
                lastEffect = void 0;
                var create = updateQueue.create, inst = updateQueue.inst;
                lastEffect = create();
                inst.destroy = lastEffect;
              }
              updateQueue = updateQueue.next;
            } while (updateQueue !== firstEffect);
          }
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
      }
      function commitHookEffectListUnmount(flags, finishedWork, nearestMountedAncestor$jscomp$0) {
        try {
          var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
          if (null !== lastEffect) {
            var firstEffect = lastEffect.next;
            updateQueue = firstEffect;
            do {
              if ((updateQueue.tag & flags) === flags) {
                var inst = updateQueue.inst, destroy = inst.destroy;
                if (void 0 !== destroy) {
                  inst.destroy = void 0;
                  lastEffect = finishedWork;
                  var nearestMountedAncestor = nearestMountedAncestor$jscomp$0, destroy_ = destroy;
                  try {
                    destroy_();
                  } catch (error) {
                    captureCommitPhaseError(
                      lastEffect,
                      nearestMountedAncestor,
                      error
                    );
                  }
                }
              }
              updateQueue = updateQueue.next;
            } while (updateQueue !== firstEffect);
          }
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
      }
      function commitClassCallbacks(finishedWork) {
        var updateQueue = finishedWork.updateQueue;
        if (null !== updateQueue) {
          var instance = finishedWork.stateNode;
          try {
            commitCallbacks(updateQueue, instance);
          } catch (error) {
            captureCommitPhaseError(finishedWork, finishedWork.return, error);
          }
        }
      }
      function safelyCallComponentWillUnmount(current, nearestMountedAncestor, instance) {
        instance.props = resolveClassComponentProps(
          current.type,
          current.memoizedProps
        );
        instance.state = current.memoizedState;
        try {
          instance.componentWillUnmount();
        } catch (error) {
          captureCommitPhaseError(current, nearestMountedAncestor, error);
        }
      }
      function safelyAttachRef(current, nearestMountedAncestor) {
        try {
          var ref = current.ref;
          if (null !== ref) {
            switch (current.tag) {
              case 26:
              case 27:
              case 5:
                var instanceToUse = current.stateNode;
                break;
              case 30:
                instanceToUse = current.stateNode;
                break;
              default:
                instanceToUse = current.stateNode;
            }
            "function" === typeof ref ? current.refCleanup = ref(instanceToUse) : ref.current = instanceToUse;
          }
        } catch (error) {
          captureCommitPhaseError(current, nearestMountedAncestor, error);
        }
      }
      function safelyDetachRef(current, nearestMountedAncestor) {
        var ref = current.ref, refCleanup = current.refCleanup;
        if (null !== ref)
          if ("function" === typeof refCleanup)
            try {
              refCleanup();
            } catch (error) {
              captureCommitPhaseError(current, nearestMountedAncestor, error);
            } finally {
              current.refCleanup = null, current = current.alternate, null != current && (current.refCleanup = null);
            }
          else if ("function" === typeof ref)
            try {
              ref(null);
            } catch (error$140) {
              captureCommitPhaseError(current, nearestMountedAncestor, error$140);
            }
          else ref.current = null;
      }
      function commitHostMount(finishedWork) {
        var type = finishedWork.type, props = finishedWork.memoizedProps, instance = finishedWork.stateNode;
        try {
          a: switch (type) {
            case "button":
            case "input":
            case "select":
            case "textarea":
              props.autoFocus && instance.focus();
              break a;
            case "img":
              props.src ? instance.src = props.src : props.srcSet && (instance.srcset = props.srcSet);
          }
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
      }
      function commitHostUpdate(finishedWork, newProps, oldProps) {
        try {
          var domElement = finishedWork.stateNode;
          updateProperties(domElement, finishedWork.type, oldProps, newProps);
          domElement[internalPropsKey] = newProps;
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
      }
      function isHostParent(fiber) {
        return 5 === fiber.tag || 3 === fiber.tag || 26 === fiber.tag || 27 === fiber.tag && isSingletonScope(fiber.type) || 4 === fiber.tag;
      }
      function getHostSibling(fiber) {
        a: for (; ; ) {
          for (; null === fiber.sibling; ) {
            if (null === fiber.return || isHostParent(fiber.return)) return null;
            fiber = fiber.return;
          }
          fiber.sibling.return = fiber.return;
          for (fiber = fiber.sibling; 5 !== fiber.tag && 6 !== fiber.tag && 18 !== fiber.tag; ) {
            if (27 === fiber.tag && isSingletonScope(fiber.type)) continue a;
            if (fiber.flags & 2) continue a;
            if (null === fiber.child || 4 === fiber.tag) continue a;
            else fiber.child.return = fiber, fiber = fiber.child;
          }
          if (!(fiber.flags & 2)) return fiber.stateNode;
        }
      }
      function insertOrAppendPlacementNodeIntoContainer(node, before, parent) {
        var tag = node.tag;
        if (5 === tag || 6 === tag)
          node = node.stateNode, before ? (9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent).insertBefore(node, before) : (before = 9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent, before.appendChild(node), parent = parent._reactRootContainer, null !== parent && void 0 !== parent || null !== before.onclick || (before.onclick = noop$1));
        else if (4 !== tag && (27 === tag && isSingletonScope(node.type) && (parent = node.stateNode, before = null), node = node.child, null !== node))
          for (insertOrAppendPlacementNodeIntoContainer(node, before, parent), node = node.sibling; null !== node; )
            insertOrAppendPlacementNodeIntoContainer(node, before, parent), node = node.sibling;
      }
      function insertOrAppendPlacementNode(node, before, parent) {
        var tag = node.tag;
        if (5 === tag || 6 === tag)
          node = node.stateNode, before ? parent.insertBefore(node, before) : parent.appendChild(node);
        else if (4 !== tag && (27 === tag && isSingletonScope(node.type) && (parent = node.stateNode), node = node.child, null !== node))
          for (insertOrAppendPlacementNode(node, before, parent), node = node.sibling; null !== node; )
            insertOrAppendPlacementNode(node, before, parent), node = node.sibling;
      }
      function commitHostSingletonAcquisition(finishedWork) {
        var singleton = finishedWork.stateNode, props = finishedWork.memoizedProps;
        try {
          for (var type = finishedWork.type, attributes = singleton.attributes; attributes.length; )
            singleton.removeAttributeNode(attributes[0]);
          setInitialProperties(singleton, type, props);
          singleton[internalInstanceKey] = finishedWork;
          singleton[internalPropsKey] = props;
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
      }
      var offscreenSubtreeIsHidden = false;
      var offscreenSubtreeWasHidden = false;
      var needsFormReset = false;
      var PossiblyWeakSet = "function" === typeof WeakSet ? WeakSet : Set;
      var nextEffect = null;
      function commitBeforeMutationEffects(root2, firstChild) {
        root2 = root2.containerInfo;
        eventsEnabled = _enabled;
        root2 = getActiveElementDeep(root2);
        if (hasSelectionCapabilities(root2)) {
          if ("selectionStart" in root2)
            var JSCompiler_temp = {
              start: root2.selectionStart,
              end: root2.selectionEnd
            };
          else
            a: {
              JSCompiler_temp = (JSCompiler_temp = root2.ownerDocument) && JSCompiler_temp.defaultView || window;
              var selection = JSCompiler_temp.getSelection && JSCompiler_temp.getSelection();
              if (selection && 0 !== selection.rangeCount) {
                JSCompiler_temp = selection.anchorNode;
                var anchorOffset = selection.anchorOffset, focusNode = selection.focusNode;
                selection = selection.focusOffset;
                try {
                  JSCompiler_temp.nodeType, focusNode.nodeType;
                } catch (e$20) {
                  JSCompiler_temp = null;
                  break a;
                }
                var length = 0, start = -1, end = -1, indexWithinAnchor = 0, indexWithinFocus = 0, node = root2, parentNode = null;
                b: for (; ; ) {
                  for (var next; ; ) {
                    node !== JSCompiler_temp || 0 !== anchorOffset && 3 !== node.nodeType || (start = length + anchorOffset);
                    node !== focusNode || 0 !== selection && 3 !== node.nodeType || (end = length + selection);
                    3 === node.nodeType && (length += node.nodeValue.length);
                    if (null === (next = node.firstChild)) break;
                    parentNode = node;
                    node = next;
                  }
                  for (; ; ) {
                    if (node === root2) break b;
                    parentNode === JSCompiler_temp && ++indexWithinAnchor === anchorOffset && (start = length);
                    parentNode === focusNode && ++indexWithinFocus === selection && (end = length);
                    if (null !== (next = node.nextSibling)) break;
                    node = parentNode;
                    parentNode = node.parentNode;
                  }
                  node = next;
                }
                JSCompiler_temp = -1 === start || -1 === end ? null : { start, end };
              } else JSCompiler_temp = null;
            }
          JSCompiler_temp = JSCompiler_temp || { start: 0, end: 0 };
        } else JSCompiler_temp = null;
        selectionInformation = { focusedElem: root2, selectionRange: JSCompiler_temp };
        _enabled = false;
        for (nextEffect = firstChild; null !== nextEffect; )
          if (firstChild = nextEffect, root2 = firstChild.child, 0 !== (firstChild.subtreeFlags & 1028) && null !== root2)
            root2.return = firstChild, nextEffect = root2;
          else
            for (; null !== nextEffect; ) {
              firstChild = nextEffect;
              focusNode = firstChild.alternate;
              root2 = firstChild.flags;
              switch (firstChild.tag) {
                case 0:
                  if (0 !== (root2 & 4) && (root2 = firstChild.updateQueue, root2 = null !== root2 ? root2.events : null, null !== root2))
                    for (JSCompiler_temp = 0; JSCompiler_temp < root2.length; JSCompiler_temp++)
                      anchorOffset = root2[JSCompiler_temp], anchorOffset.ref.impl = anchorOffset.nextImpl;
                  break;
                case 11:
                case 15:
                  break;
                case 1:
                  if (0 !== (root2 & 1024) && null !== focusNode) {
                    root2 = void 0;
                    JSCompiler_temp = firstChild;
                    anchorOffset = focusNode.memoizedProps;
                    focusNode = focusNode.memoizedState;
                    selection = JSCompiler_temp.stateNode;
                    try {
                      var resolvedPrevProps = resolveClassComponentProps(
                        JSCompiler_temp.type,
                        anchorOffset
                      );
                      root2 = selection.getSnapshotBeforeUpdate(
                        resolvedPrevProps,
                        focusNode
                      );
                      selection.__reactInternalSnapshotBeforeUpdate = root2;
                    } catch (error) {
                      captureCommitPhaseError(
                        JSCompiler_temp,
                        JSCompiler_temp.return,
                        error
                      );
                    }
                  }
                  break;
                case 3:
                  if (0 !== (root2 & 1024)) {
                    if (root2 = firstChild.stateNode.containerInfo, JSCompiler_temp = root2.nodeType, 9 === JSCompiler_temp)
                      clearContainerSparingly(root2);
                    else if (1 === JSCompiler_temp)
                      switch (root2.nodeName) {
                        case "HEAD":
                        case "HTML":
                        case "BODY":
                          clearContainerSparingly(root2);
                          break;
                        default:
                          root2.textContent = "";
                      }
                  }
                  break;
                case 5:
                case 26:
                case 27:
                case 6:
                case 4:
                case 17:
                  break;
                default:
                  if (0 !== (root2 & 1024)) throw Error(formatProdErrorMessage(163));
              }
              root2 = firstChild.sibling;
              if (null !== root2) {
                root2.return = firstChild.return;
                nextEffect = root2;
                break;
              }
              nextEffect = firstChild.return;
            }
      }
      function commitLayoutEffectOnFiber(finishedRoot, current, finishedWork) {
        var flags = finishedWork.flags;
        switch (finishedWork.tag) {
          case 0:
          case 11:
          case 15:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            flags & 4 && commitHookEffectListMount(5, finishedWork);
            break;
          case 1:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            if (flags & 4)
              if (finishedRoot = finishedWork.stateNode, null === current)
                try {
                  finishedRoot.componentDidMount();
                } catch (error) {
                  captureCommitPhaseError(finishedWork, finishedWork.return, error);
                }
              else {
                var prevProps = resolveClassComponentProps(
                  finishedWork.type,
                  current.memoizedProps
                );
                current = current.memoizedState;
                try {
                  finishedRoot.componentDidUpdate(
                    prevProps,
                    current,
                    finishedRoot.__reactInternalSnapshotBeforeUpdate
                  );
                } catch (error$139) {
                  captureCommitPhaseError(
                    finishedWork,
                    finishedWork.return,
                    error$139
                  );
                }
              }
            flags & 64 && commitClassCallbacks(finishedWork);
            flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
            break;
          case 3:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            if (flags & 64 && (finishedRoot = finishedWork.updateQueue, null !== finishedRoot)) {
              current = null;
              if (null !== finishedWork.child)
                switch (finishedWork.child.tag) {
                  case 27:
                  case 5:
                    current = finishedWork.child.stateNode;
                    break;
                  case 1:
                    current = finishedWork.child.stateNode;
                }
              try {
                commitCallbacks(finishedRoot, current);
              } catch (error) {
                captureCommitPhaseError(finishedWork, finishedWork.return, error);
              }
            }
            break;
          case 27:
            null === current && flags & 4 && commitHostSingletonAcquisition(finishedWork);
          case 26:
          case 5:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            null === current && flags & 4 && commitHostMount(finishedWork);
            flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
            break;
          case 12:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            break;
          case 31:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
            break;
          case 13:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
            flags & 64 && (finishedRoot = finishedWork.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot && (finishedWork = retryDehydratedSuspenseBoundary.bind(
              null,
              finishedWork
            ), registerSuspenseInstanceRetry(finishedRoot, finishedWork))));
            break;
          case 22:
            flags = null !== finishedWork.memoizedState || offscreenSubtreeIsHidden;
            if (!flags) {
              current = null !== current && null !== current.memoizedState || offscreenSubtreeWasHidden;
              prevProps = offscreenSubtreeIsHidden;
              var prevOffscreenSubtreeWasHidden = offscreenSubtreeWasHidden;
              offscreenSubtreeIsHidden = flags;
              (offscreenSubtreeWasHidden = current) && !prevOffscreenSubtreeWasHidden ? recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                0 !== (finishedWork.subtreeFlags & 8772)
              ) : recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
              offscreenSubtreeIsHidden = prevProps;
              offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden;
            }
            break;
          case 30:
            break;
          default:
            recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
        }
      }
      function detachFiberAfterEffects(fiber) {
        var alternate = fiber.alternate;
        null !== alternate && (fiber.alternate = null, detachFiberAfterEffects(alternate));
        fiber.child = null;
        fiber.deletions = null;
        fiber.sibling = null;
        5 === fiber.tag && (alternate = fiber.stateNode, null !== alternate && detachDeletedInstance(alternate));
        fiber.stateNode = null;
        fiber.return = null;
        fiber.dependencies = null;
        fiber.memoizedProps = null;
        fiber.memoizedState = null;
        fiber.pendingProps = null;
        fiber.stateNode = null;
        fiber.updateQueue = null;
      }
      var hostParent = null;
      var hostParentIsContainer = false;
      function recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, parent) {
        for (parent = parent.child; null !== parent; )
          commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, parent), parent = parent.sibling;
      }
      function commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, deletedFiber) {
        if (injectedHook && "function" === typeof injectedHook.onCommitFiberUnmount)
          try {
            injectedHook.onCommitFiberUnmount(rendererID, deletedFiber);
          } catch (err) {
          }
        switch (deletedFiber.tag) {
          case 26:
            offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            deletedFiber.memoizedState ? deletedFiber.memoizedState.count-- : deletedFiber.stateNode && (deletedFiber = deletedFiber.stateNode, deletedFiber.parentNode.removeChild(deletedFiber));
            break;
          case 27:
            offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
            var prevHostParent = hostParent, prevHostParentIsContainer = hostParentIsContainer;
            isSingletonScope(deletedFiber.type) && (hostParent = deletedFiber.stateNode, hostParentIsContainer = false);
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            releaseSingletonInstance(deletedFiber.stateNode);
            hostParent = prevHostParent;
            hostParentIsContainer = prevHostParentIsContainer;
            break;
          case 5:
            offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
          case 6:
            prevHostParent = hostParent;
            prevHostParentIsContainer = hostParentIsContainer;
            hostParent = null;
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            hostParent = prevHostParent;
            hostParentIsContainer = prevHostParentIsContainer;
            if (null !== hostParent)
              if (hostParentIsContainer)
                try {
                  (9 === hostParent.nodeType ? hostParent.body : "HTML" === hostParent.nodeName ? hostParent.ownerDocument.body : hostParent).removeChild(deletedFiber.stateNode);
                } catch (error) {
                  captureCommitPhaseError(
                    deletedFiber,
                    nearestMountedAncestor,
                    error
                  );
                }
              else
                try {
                  hostParent.removeChild(deletedFiber.stateNode);
                } catch (error) {
                  captureCommitPhaseError(
                    deletedFiber,
                    nearestMountedAncestor,
                    error
                  );
                }
            break;
          case 18:
            null !== hostParent && (hostParentIsContainer ? (finishedRoot = hostParent, clearHydrationBoundary(
              9 === finishedRoot.nodeType ? finishedRoot.body : "HTML" === finishedRoot.nodeName ? finishedRoot.ownerDocument.body : finishedRoot,
              deletedFiber.stateNode
            ), retryIfBlockedOn(finishedRoot)) : clearHydrationBoundary(hostParent, deletedFiber.stateNode));
            break;
          case 4:
            prevHostParent = hostParent;
            prevHostParentIsContainer = hostParentIsContainer;
            hostParent = deletedFiber.stateNode.containerInfo;
            hostParentIsContainer = true;
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            hostParent = prevHostParent;
            hostParentIsContainer = prevHostParentIsContainer;
            break;
          case 0:
          case 11:
          case 14:
          case 15:
            commitHookEffectListUnmount(2, deletedFiber, nearestMountedAncestor);
            offscreenSubtreeWasHidden || commitHookEffectListUnmount(4, deletedFiber, nearestMountedAncestor);
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            break;
          case 1:
            offscreenSubtreeWasHidden || (safelyDetachRef(deletedFiber, nearestMountedAncestor), prevHostParent = deletedFiber.stateNode, "function" === typeof prevHostParent.componentWillUnmount && safelyCallComponentWillUnmount(
              deletedFiber,
              nearestMountedAncestor,
              prevHostParent
            ));
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            break;
          case 21:
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            break;
          case 22:
            offscreenSubtreeWasHidden = (prevHostParent = offscreenSubtreeWasHidden) || null !== deletedFiber.memoizedState;
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
            offscreenSubtreeWasHidden = prevHostParent;
            break;
          default:
            recursivelyTraverseDeletionEffects(
              finishedRoot,
              nearestMountedAncestor,
              deletedFiber
            );
        }
      }
      function commitActivityHydrationCallbacks(finishedRoot, finishedWork) {
        if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot))) {
          finishedRoot = finishedRoot.dehydrated;
          try {
            retryIfBlockedOn(finishedRoot);
          } catch (error) {
            captureCommitPhaseError(finishedWork, finishedWork.return, error);
          }
        }
      }
      function commitSuspenseHydrationCallbacks(finishedRoot, finishedWork) {
        if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot))))
          try {
            retryIfBlockedOn(finishedRoot);
          } catch (error) {
            captureCommitPhaseError(finishedWork, finishedWork.return, error);
          }
      }
      function getRetryCache(finishedWork) {
        switch (finishedWork.tag) {
          case 31:
          case 13:
          case 19:
            var retryCache = finishedWork.stateNode;
            null === retryCache && (retryCache = finishedWork.stateNode = new PossiblyWeakSet());
            return retryCache;
          case 22:
            return finishedWork = finishedWork.stateNode, retryCache = finishedWork._retryCache, null === retryCache && (retryCache = finishedWork._retryCache = new PossiblyWeakSet()), retryCache;
          default:
            throw Error(formatProdErrorMessage(435, finishedWork.tag));
        }
      }
      function attachSuspenseRetryListeners(finishedWork, wakeables) {
        var retryCache = getRetryCache(finishedWork);
        wakeables.forEach(function(wakeable) {
          if (!retryCache.has(wakeable)) {
            retryCache.add(wakeable);
            var retry = resolveRetryWakeable.bind(null, finishedWork, wakeable);
            wakeable.then(retry, retry);
          }
        });
      }
      function recursivelyTraverseMutationEffects(root$jscomp$0, parentFiber) {
        var deletions = parentFiber.deletions;
        if (null !== deletions)
          for (var i = 0; i < deletions.length; i++) {
            var childToDelete = deletions[i], root2 = root$jscomp$0, returnFiber = parentFiber, parent = returnFiber;
            a: for (; null !== parent; ) {
              switch (parent.tag) {
                case 27:
                  if (isSingletonScope(parent.type)) {
                    hostParent = parent.stateNode;
                    hostParentIsContainer = false;
                    break a;
                  }
                  break;
                case 5:
                  hostParent = parent.stateNode;
                  hostParentIsContainer = false;
                  break a;
                case 3:
                case 4:
                  hostParent = parent.stateNode.containerInfo;
                  hostParentIsContainer = true;
                  break a;
              }
              parent = parent.return;
            }
            if (null === hostParent) throw Error(formatProdErrorMessage(160));
            commitDeletionEffectsOnFiber(root2, returnFiber, childToDelete);
            hostParent = null;
            hostParentIsContainer = false;
            root2 = childToDelete.alternate;
            null !== root2 && (root2.return = null);
            childToDelete.return = null;
          }
        if (parentFiber.subtreeFlags & 13886)
          for (parentFiber = parentFiber.child; null !== parentFiber; )
            commitMutationEffectsOnFiber(parentFiber, root$jscomp$0), parentFiber = parentFiber.sibling;
      }
      var currentHoistableRoot = null;
      function commitMutationEffectsOnFiber(finishedWork, root2) {
        var current = finishedWork.alternate, flags = finishedWork.flags;
        switch (finishedWork.tag) {
          case 0:
          case 11:
          case 14:
          case 15:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            flags & 4 && (commitHookEffectListUnmount(3, finishedWork, finishedWork.return), commitHookEffectListMount(3, finishedWork), commitHookEffectListUnmount(5, finishedWork, finishedWork.return));
            break;
          case 1:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
            flags & 64 && offscreenSubtreeIsHidden && (finishedWork = finishedWork.updateQueue, null !== finishedWork && (flags = finishedWork.callbacks, null !== flags && (current = finishedWork.shared.hiddenCallbacks, finishedWork.shared.hiddenCallbacks = null === current ? flags : current.concat(flags))));
            break;
          case 26:
            var hoistableRoot = currentHoistableRoot;
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
            if (flags & 4) {
              var currentResource = null !== current ? current.memoizedState : null;
              flags = finishedWork.memoizedState;
              if (null === current)
                if (null === flags)
                  if (null === finishedWork.stateNode) {
                    a: {
                      flags = finishedWork.type;
                      current = finishedWork.memoizedProps;
                      hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
                      b: switch (flags) {
                        case "title":
                          currentResource = hoistableRoot.getElementsByTagName("title")[0];
                          if (!currentResource || currentResource[internalHoistableMarker] || currentResource[internalInstanceKey] || "http://www.w3.org/2000/svg" === currentResource.namespaceURI || currentResource.hasAttribute("itemprop"))
                            currentResource = hoistableRoot.createElement(flags), hoistableRoot.head.insertBefore(
                              currentResource,
                              hoistableRoot.querySelector("head > title")
                            );
                          setInitialProperties(currentResource, flags, current);
                          currentResource[internalInstanceKey] = finishedWork;
                          markNodeAsHoistable(currentResource);
                          flags = currentResource;
                          break a;
                        case "link":
                          var maybeNodes = getHydratableHoistableCache(
                            "link",
                            "href",
                            hoistableRoot
                          ).get(flags + (current.href || ""));
                          if (maybeNodes) {
                            for (var i = 0; i < maybeNodes.length; i++)
                              if (currentResource = maybeNodes[i], currentResource.getAttribute("href") === (null == current.href || "" === current.href ? null : current.href) && currentResource.getAttribute("rel") === (null == current.rel ? null : current.rel) && currentResource.getAttribute("title") === (null == current.title ? null : current.title) && currentResource.getAttribute("crossorigin") === (null == current.crossOrigin ? null : current.crossOrigin)) {
                                maybeNodes.splice(i, 1);
                                break b;
                              }
                          }
                          currentResource = hoistableRoot.createElement(flags);
                          setInitialProperties(currentResource, flags, current);
                          hoistableRoot.head.appendChild(currentResource);
                          break;
                        case "meta":
                          if (maybeNodes = getHydratableHoistableCache(
                            "meta",
                            "content",
                            hoistableRoot
                          ).get(flags + (current.content || ""))) {
                            for (i = 0; i < maybeNodes.length; i++)
                              if (currentResource = maybeNodes[i], currentResource.getAttribute("content") === (null == current.content ? null : "" + current.content) && currentResource.getAttribute("name") === (null == current.name ? null : current.name) && currentResource.getAttribute("property") === (null == current.property ? null : current.property) && currentResource.getAttribute("http-equiv") === (null == current.httpEquiv ? null : current.httpEquiv) && currentResource.getAttribute("charset") === (null == current.charSet ? null : current.charSet)) {
                                maybeNodes.splice(i, 1);
                                break b;
                              }
                          }
                          currentResource = hoistableRoot.createElement(flags);
                          setInitialProperties(currentResource, flags, current);
                          hoistableRoot.head.appendChild(currentResource);
                          break;
                        default:
                          throw Error(formatProdErrorMessage(468, flags));
                      }
                      currentResource[internalInstanceKey] = finishedWork;
                      markNodeAsHoistable(currentResource);
                      flags = currentResource;
                    }
                    finishedWork.stateNode = flags;
                  } else
                    mountHoistable(
                      hoistableRoot,
                      finishedWork.type,
                      finishedWork.stateNode
                    );
                else
                  finishedWork.stateNode = acquireResource(
                    hoistableRoot,
                    flags,
                    finishedWork.memoizedProps
                  );
              else
                currentResource !== flags ? (null === currentResource ? null !== current.stateNode && (current = current.stateNode, current.parentNode.removeChild(current)) : currentResource.count--, null === flags ? mountHoistable(
                  hoistableRoot,
                  finishedWork.type,
                  finishedWork.stateNode
                ) : acquireResource(
                  hoistableRoot,
                  flags,
                  finishedWork.memoizedProps
                )) : null === flags && null !== finishedWork.stateNode && commitHostUpdate(
                  finishedWork,
                  finishedWork.memoizedProps,
                  current.memoizedProps
                );
            }
            break;
          case 27:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
            null !== current && flags & 4 && commitHostUpdate(
              finishedWork,
              finishedWork.memoizedProps,
              current.memoizedProps
            );
            break;
          case 5:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
            if (finishedWork.flags & 32) {
              hoistableRoot = finishedWork.stateNode;
              try {
                setTextContent(hoistableRoot, "");
              } catch (error) {
                captureCommitPhaseError(finishedWork, finishedWork.return, error);
              }
            }
            flags & 4 && null != finishedWork.stateNode && (hoistableRoot = finishedWork.memoizedProps, commitHostUpdate(
              finishedWork,
              hoistableRoot,
              null !== current ? current.memoizedProps : hoistableRoot
            ));
            flags & 1024 && (needsFormReset = true);
            break;
          case 6:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            if (flags & 4) {
              if (null === finishedWork.stateNode)
                throw Error(formatProdErrorMessage(162));
              flags = finishedWork.memoizedProps;
              current = finishedWork.stateNode;
              try {
                current.nodeValue = flags;
              } catch (error) {
                captureCommitPhaseError(finishedWork, finishedWork.return, error);
              }
            }
            break;
          case 3:
            tagCaches = null;
            hoistableRoot = currentHoistableRoot;
            currentHoistableRoot = getHoistableRoot(root2.containerInfo);
            recursivelyTraverseMutationEffects(root2, finishedWork);
            currentHoistableRoot = hoistableRoot;
            commitReconciliationEffects(finishedWork);
            if (flags & 4 && null !== current && current.memoizedState.isDehydrated)
              try {
                retryIfBlockedOn(root2.containerInfo);
              } catch (error) {
                captureCommitPhaseError(finishedWork, finishedWork.return, error);
              }
            needsFormReset && (needsFormReset = false, recursivelyResetForms(finishedWork));
            break;
          case 4:
            flags = currentHoistableRoot;
            currentHoistableRoot = getHoistableRoot(
              finishedWork.stateNode.containerInfo
            );
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            currentHoistableRoot = flags;
            break;
          case 12:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            break;
          case 31:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            flags & 4 && (flags = finishedWork.updateQueue, null !== flags && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, flags)));
            break;
          case 13:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            finishedWork.child.flags & 8192 && null !== finishedWork.memoizedState !== (null !== current && null !== current.memoizedState) && (globalMostRecentFallbackTime = now());
            flags & 4 && (flags = finishedWork.updateQueue, null !== flags && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, flags)));
            break;
          case 22:
            hoistableRoot = null !== finishedWork.memoizedState;
            var wasHidden = null !== current && null !== current.memoizedState, prevOffscreenSubtreeIsHidden = offscreenSubtreeIsHidden, prevOffscreenSubtreeWasHidden = offscreenSubtreeWasHidden;
            offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden || hoistableRoot;
            offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden || wasHidden;
            recursivelyTraverseMutationEffects(root2, finishedWork);
            offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden;
            offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden;
            commitReconciliationEffects(finishedWork);
            if (flags & 8192)
              a: for (root2 = finishedWork.stateNode, root2._visibility = hoistableRoot ? root2._visibility & -2 : root2._visibility | 1, hoistableRoot && (null === current || wasHidden || offscreenSubtreeIsHidden || offscreenSubtreeWasHidden || recursivelyTraverseDisappearLayoutEffects(finishedWork)), current = null, root2 = finishedWork; ; ) {
                if (5 === root2.tag || 26 === root2.tag) {
                  if (null === current) {
                    wasHidden = current = root2;
                    try {
                      if (currentResource = wasHidden.stateNode, hoistableRoot)
                        maybeNodes = currentResource.style, "function" === typeof maybeNodes.setProperty ? maybeNodes.setProperty("display", "none", "important") : maybeNodes.display = "none";
                      else {
                        i = wasHidden.stateNode;
                        var styleProp = wasHidden.memoizedProps.style, display = void 0 !== styleProp && null !== styleProp && styleProp.hasOwnProperty("display") ? styleProp.display : null;
                        i.style.display = null == display || "boolean" === typeof display ? "" : ("" + display).trim();
                      }
                    } catch (error) {
                      captureCommitPhaseError(wasHidden, wasHidden.return, error);
                    }
                  }
                } else if (6 === root2.tag) {
                  if (null === current) {
                    wasHidden = root2;
                    try {
                      wasHidden.stateNode.nodeValue = hoistableRoot ? "" : wasHidden.memoizedProps;
                    } catch (error) {
                      captureCommitPhaseError(wasHidden, wasHidden.return, error);
                    }
                  }
                } else if (18 === root2.tag) {
                  if (null === current) {
                    wasHidden = root2;
                    try {
                      var instance = wasHidden.stateNode;
                      hoistableRoot ? hideOrUnhideDehydratedBoundary(instance, true) : hideOrUnhideDehydratedBoundary(wasHidden.stateNode, false);
                    } catch (error) {
                      captureCommitPhaseError(wasHidden, wasHidden.return, error);
                    }
                  }
                } else if ((22 !== root2.tag && 23 !== root2.tag || null === root2.memoizedState || root2 === finishedWork) && null !== root2.child) {
                  root2.child.return = root2;
                  root2 = root2.child;
                  continue;
                }
                if (root2 === finishedWork) break a;
                for (; null === root2.sibling; ) {
                  if (null === root2.return || root2.return === finishedWork) break a;
                  current === root2 && (current = null);
                  root2 = root2.return;
                }
                current === root2 && (current = null);
                root2.sibling.return = root2.return;
                root2 = root2.sibling;
              }
            flags & 4 && (flags = finishedWork.updateQueue, null !== flags && (current = flags.retryQueue, null !== current && (flags.retryQueue = null, attachSuspenseRetryListeners(finishedWork, current))));
            break;
          case 19:
            recursivelyTraverseMutationEffects(root2, finishedWork);
            commitReconciliationEffects(finishedWork);
            flags & 4 && (flags = finishedWork.updateQueue, null !== flags && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, flags)));
            break;
          case 30:
            break;
          case 21:
            break;
          default:
            recursivelyTraverseMutationEffects(root2, finishedWork), commitReconciliationEffects(finishedWork);
        }
      }
      function commitReconciliationEffects(finishedWork) {
        var flags = finishedWork.flags;
        if (flags & 2) {
          try {
            for (var hostParentFiber, parentFiber = finishedWork.return; null !== parentFiber; ) {
              if (isHostParent(parentFiber)) {
                hostParentFiber = parentFiber;
                break;
              }
              parentFiber = parentFiber.return;
            }
            if (null == hostParentFiber) throw Error(formatProdErrorMessage(160));
            switch (hostParentFiber.tag) {
              case 27:
                var parent = hostParentFiber.stateNode, before = getHostSibling(finishedWork);
                insertOrAppendPlacementNode(finishedWork, before, parent);
                break;
              case 5:
                var parent$141 = hostParentFiber.stateNode;
                hostParentFiber.flags & 32 && (setTextContent(parent$141, ""), hostParentFiber.flags &= -33);
                var before$142 = getHostSibling(finishedWork);
                insertOrAppendPlacementNode(finishedWork, before$142, parent$141);
                break;
              case 3:
              case 4:
                var parent$143 = hostParentFiber.stateNode.containerInfo, before$144 = getHostSibling(finishedWork);
                insertOrAppendPlacementNodeIntoContainer(
                  finishedWork,
                  before$144,
                  parent$143
                );
                break;
              default:
                throw Error(formatProdErrorMessage(161));
            }
          } catch (error) {
            captureCommitPhaseError(finishedWork, finishedWork.return, error);
          }
          finishedWork.flags &= -3;
        }
        flags & 4096 && (finishedWork.flags &= -4097);
      }
      function recursivelyResetForms(parentFiber) {
        if (parentFiber.subtreeFlags & 1024)
          for (parentFiber = parentFiber.child; null !== parentFiber; ) {
            var fiber = parentFiber;
            recursivelyResetForms(fiber);
            5 === fiber.tag && fiber.flags & 1024 && fiber.stateNode.reset();
            parentFiber = parentFiber.sibling;
          }
      }
      function recursivelyTraverseLayoutEffects(root2, parentFiber) {
        if (parentFiber.subtreeFlags & 8772)
          for (parentFiber = parentFiber.child; null !== parentFiber; )
            commitLayoutEffectOnFiber(root2, parentFiber.alternate, parentFiber), parentFiber = parentFiber.sibling;
      }
      function recursivelyTraverseDisappearLayoutEffects(parentFiber) {
        for (parentFiber = parentFiber.child; null !== parentFiber; ) {
          var finishedWork = parentFiber;
          switch (finishedWork.tag) {
            case 0:
            case 11:
            case 14:
            case 15:
              commitHookEffectListUnmount(4, finishedWork, finishedWork.return);
              recursivelyTraverseDisappearLayoutEffects(finishedWork);
              break;
            case 1:
              safelyDetachRef(finishedWork, finishedWork.return);
              var instance = finishedWork.stateNode;
              "function" === typeof instance.componentWillUnmount && safelyCallComponentWillUnmount(
                finishedWork,
                finishedWork.return,
                instance
              );
              recursivelyTraverseDisappearLayoutEffects(finishedWork);
              break;
            case 27:
              releaseSingletonInstance(finishedWork.stateNode);
            case 26:
            case 5:
              safelyDetachRef(finishedWork, finishedWork.return);
              recursivelyTraverseDisappearLayoutEffects(finishedWork);
              break;
            case 22:
              null === finishedWork.memoizedState && recursivelyTraverseDisappearLayoutEffects(finishedWork);
              break;
            case 30:
              recursivelyTraverseDisappearLayoutEffects(finishedWork);
              break;
            default:
              recursivelyTraverseDisappearLayoutEffects(finishedWork);
          }
          parentFiber = parentFiber.sibling;
        }
      }
      function recursivelyTraverseReappearLayoutEffects(finishedRoot$jscomp$0, parentFiber, includeWorkInProgressEffects) {
        includeWorkInProgressEffects = includeWorkInProgressEffects && 0 !== (parentFiber.subtreeFlags & 8772);
        for (parentFiber = parentFiber.child; null !== parentFiber; ) {
          var current = parentFiber.alternate, finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags;
          switch (finishedWork.tag) {
            case 0:
            case 11:
            case 15:
              recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
              commitHookEffectListMount(4, finishedWork);
              break;
            case 1:
              recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
              current = finishedWork;
              finishedRoot = current.stateNode;
              if ("function" === typeof finishedRoot.componentDidMount)
                try {
                  finishedRoot.componentDidMount();
                } catch (error) {
                  captureCommitPhaseError(current, current.return, error);
                }
              current = finishedWork;
              finishedRoot = current.updateQueue;
              if (null !== finishedRoot) {
                var instance = current.stateNode;
                try {
                  var hiddenCallbacks = finishedRoot.shared.hiddenCallbacks;
                  if (null !== hiddenCallbacks)
                    for (finishedRoot.shared.hiddenCallbacks = null, finishedRoot = 0; finishedRoot < hiddenCallbacks.length; finishedRoot++)
                      callCallback(hiddenCallbacks[finishedRoot], instance);
                } catch (error) {
                  captureCommitPhaseError(current, current.return, error);
                }
              }
              includeWorkInProgressEffects && flags & 64 && commitClassCallbacks(finishedWork);
              safelyAttachRef(finishedWork, finishedWork.return);
              break;
            case 27:
              commitHostSingletonAcquisition(finishedWork);
            case 26:
            case 5:
              recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
              includeWorkInProgressEffects && null === current && flags & 4 && commitHostMount(finishedWork);
              safelyAttachRef(finishedWork, finishedWork.return);
              break;
            case 12:
              recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
              break;
            case 31:
              recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
              includeWorkInProgressEffects && flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
              break;
            case 13:
              recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
              includeWorkInProgressEffects && flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
              break;
            case 22:
              null === finishedWork.memoizedState && recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
              safelyAttachRef(finishedWork, finishedWork.return);
              break;
            case 30:
              break;
            default:
              recursivelyTraverseReappearLayoutEffects(
                finishedRoot,
                finishedWork,
                includeWorkInProgressEffects
              );
          }
          parentFiber = parentFiber.sibling;
        }
      }
      function commitOffscreenPassiveMountEffects(current, finishedWork) {
        var previousCache = null;
        null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (previousCache = current.memoizedState.cachePool.pool);
        current = null;
        null !== finishedWork.memoizedState && null !== finishedWork.memoizedState.cachePool && (current = finishedWork.memoizedState.cachePool.pool);
        current !== previousCache && (null != current && current.refCount++, null != previousCache && releaseCache(previousCache));
      }
      function commitCachePassiveMountEffect(current, finishedWork) {
        current = null;
        null !== finishedWork.alternate && (current = finishedWork.alternate.memoizedState.cache);
        finishedWork = finishedWork.memoizedState.cache;
        finishedWork !== current && (finishedWork.refCount++, null != current && releaseCache(current));
      }
      function recursivelyTraversePassiveMountEffects(root2, parentFiber, committedLanes, committedTransitions) {
        if (parentFiber.subtreeFlags & 10256)
          for (parentFiber = parentFiber.child; null !== parentFiber; )
            commitPassiveMountOnFiber(
              root2,
              parentFiber,
              committedLanes,
              committedTransitions
            ), parentFiber = parentFiber.sibling;
      }
      function commitPassiveMountOnFiber(finishedRoot, finishedWork, committedLanes, committedTransitions) {
        var flags = finishedWork.flags;
        switch (finishedWork.tag) {
          case 0:
          case 11:
          case 15:
            recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            );
            flags & 2048 && commitHookEffectListMount(9, finishedWork);
            break;
          case 1:
            recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            );
            break;
          case 3:
            recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            );
            flags & 2048 && (finishedRoot = null, null !== finishedWork.alternate && (finishedRoot = finishedWork.alternate.memoizedState.cache), finishedWork = finishedWork.memoizedState.cache, finishedWork !== finishedRoot && (finishedWork.refCount++, null != finishedRoot && releaseCache(finishedRoot)));
            break;
          case 12:
            if (flags & 2048) {
              recursivelyTraversePassiveMountEffects(
                finishedRoot,
                finishedWork,
                committedLanes,
                committedTransitions
              );
              finishedRoot = finishedWork.stateNode;
              try {
                var _finishedWork$memoize2 = finishedWork.memoizedProps, id = _finishedWork$memoize2.id, onPostCommit = _finishedWork$memoize2.onPostCommit;
                "function" === typeof onPostCommit && onPostCommit(
                  id,
                  null === finishedWork.alternate ? "mount" : "update",
                  finishedRoot.passiveEffectDuration,
                  -0
                );
              } catch (error) {
                captureCommitPhaseError(finishedWork, finishedWork.return, error);
              }
            } else
              recursivelyTraversePassiveMountEffects(
                finishedRoot,
                finishedWork,
                committedLanes,
                committedTransitions
              );
            break;
          case 31:
            recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            );
            break;
          case 13:
            recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            );
            break;
          case 23:
            break;
          case 22:
            _finishedWork$memoize2 = finishedWork.stateNode;
            id = finishedWork.alternate;
            null !== finishedWork.memoizedState ? _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            ) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork) : _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            ) : (_finishedWork$memoize2._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions,
              0 !== (finishedWork.subtreeFlags & 10256) || false
            ));
            flags & 2048 && commitOffscreenPassiveMountEffects(id, finishedWork);
            break;
          case 24:
            recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            );
            flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
            break;
          default:
            recursivelyTraversePassiveMountEffects(
              finishedRoot,
              finishedWork,
              committedLanes,
              committedTransitions
            );
        }
      }
      function recursivelyTraverseReconnectPassiveEffects(finishedRoot$jscomp$0, parentFiber, committedLanes$jscomp$0, committedTransitions$jscomp$0, includeWorkInProgressEffects) {
        includeWorkInProgressEffects = includeWorkInProgressEffects && (0 !== (parentFiber.subtreeFlags & 10256) || false);
        for (parentFiber = parentFiber.child; null !== parentFiber; ) {
          var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, committedLanes = committedLanes$jscomp$0, committedTransitions = committedTransitions$jscomp$0, flags = finishedWork.flags;
          switch (finishedWork.tag) {
            case 0:
            case 11:
            case 15:
              recursivelyTraverseReconnectPassiveEffects(
                finishedRoot,
                finishedWork,
                committedLanes,
                committedTransitions,
                includeWorkInProgressEffects
              );
              commitHookEffectListMount(8, finishedWork);
              break;
            case 23:
              break;
            case 22:
              var instance = finishedWork.stateNode;
              null !== finishedWork.memoizedState ? instance._visibility & 2 ? recursivelyTraverseReconnectPassiveEffects(
                finishedRoot,
                finishedWork,
                committedLanes,
                committedTransitions,
                includeWorkInProgressEffects
              ) : recursivelyTraverseAtomicPassiveEffects(
                finishedRoot,
                finishedWork
              ) : (instance._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(
                finishedRoot,
                finishedWork,
                committedLanes,
                committedTransitions,
                includeWorkInProgressEffects
              ));
              includeWorkInProgressEffects && flags & 2048 && commitOffscreenPassiveMountEffects(
                finishedWork.alternate,
                finishedWork
              );
              break;
            case 24:
              recursivelyTraverseReconnectPassiveEffects(
                finishedRoot,
                finishedWork,
                committedLanes,
                committedTransitions,
                includeWorkInProgressEffects
              );
              includeWorkInProgressEffects && flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
              break;
            default:
              recursivelyTraverseReconnectPassiveEffects(
                finishedRoot,
                finishedWork,
                committedLanes,
                committedTransitions,
                includeWorkInProgressEffects
              );
          }
          parentFiber = parentFiber.sibling;
        }
      }
      function recursivelyTraverseAtomicPassiveEffects(finishedRoot$jscomp$0, parentFiber) {
        if (parentFiber.subtreeFlags & 10256)
          for (parentFiber = parentFiber.child; null !== parentFiber; ) {
            var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags;
            switch (finishedWork.tag) {
              case 22:
                recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
                flags & 2048 && commitOffscreenPassiveMountEffects(
                  finishedWork.alternate,
                  finishedWork
                );
                break;
              case 24:
                recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
                flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
                break;
              default:
                recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
            }
            parentFiber = parentFiber.sibling;
          }
      }
      var suspenseyCommitFlag = 8192;
      function recursivelyAccumulateSuspenseyCommit(parentFiber, committedLanes, suspendedState) {
        if (parentFiber.subtreeFlags & suspenseyCommitFlag)
          for (parentFiber = parentFiber.child; null !== parentFiber; )
            accumulateSuspenseyCommitOnFiber(
              parentFiber,
              committedLanes,
              suspendedState
            ), parentFiber = parentFiber.sibling;
      }
      function accumulateSuspenseyCommitOnFiber(fiber, committedLanes, suspendedState) {
        switch (fiber.tag) {
          case 26:
            recursivelyAccumulateSuspenseyCommit(
              fiber,
              committedLanes,
              suspendedState
            );
            fiber.flags & suspenseyCommitFlag && null !== fiber.memoizedState && suspendResource(
              suspendedState,
              currentHoistableRoot,
              fiber.memoizedState,
              fiber.memoizedProps
            );
            break;
          case 5:
            recursivelyAccumulateSuspenseyCommit(
              fiber,
              committedLanes,
              suspendedState
            );
            break;
          case 3:
          case 4:
            var previousHoistableRoot = currentHoistableRoot;
            currentHoistableRoot = getHoistableRoot(fiber.stateNode.containerInfo);
            recursivelyAccumulateSuspenseyCommit(
              fiber,
              committedLanes,
              suspendedState
            );
            currentHoistableRoot = previousHoistableRoot;
            break;
          case 22:
            null === fiber.memoizedState && (previousHoistableRoot = fiber.alternate, null !== previousHoistableRoot && null !== previousHoistableRoot.memoizedState ? (previousHoistableRoot = suspenseyCommitFlag, suspenseyCommitFlag = 16777216, recursivelyAccumulateSuspenseyCommit(
              fiber,
              committedLanes,
              suspendedState
            ), suspenseyCommitFlag = previousHoistableRoot) : recursivelyAccumulateSuspenseyCommit(
              fiber,
              committedLanes,
              suspendedState
            ));
            break;
          default:
            recursivelyAccumulateSuspenseyCommit(
              fiber,
              committedLanes,
              suspendedState
            );
        }
      }
      function detachAlternateSiblings(parentFiber) {
        var previousFiber = parentFiber.alternate;
        if (null !== previousFiber && (parentFiber = previousFiber.child, null !== parentFiber)) {
          previousFiber.child = null;
          do
            previousFiber = parentFiber.sibling, parentFiber.sibling = null, parentFiber = previousFiber;
          while (null !== parentFiber);
        }
      }
      function recursivelyTraversePassiveUnmountEffects(parentFiber) {
        var deletions = parentFiber.deletions;
        if (0 !== (parentFiber.flags & 16)) {
          if (null !== deletions)
            for (var i = 0; i < deletions.length; i++) {
              var childToDelete = deletions[i];
              nextEffect = childToDelete;
              commitPassiveUnmountEffectsInsideOfDeletedTree_begin(
                childToDelete,
                parentFiber
              );
            }
          detachAlternateSiblings(parentFiber);
        }
        if (parentFiber.subtreeFlags & 10256)
          for (parentFiber = parentFiber.child; null !== parentFiber; )
            commitPassiveUnmountOnFiber(parentFiber), parentFiber = parentFiber.sibling;
      }
      function commitPassiveUnmountOnFiber(finishedWork) {
        switch (finishedWork.tag) {
          case 0:
          case 11:
          case 15:
            recursivelyTraversePassiveUnmountEffects(finishedWork);
            finishedWork.flags & 2048 && commitHookEffectListUnmount(9, finishedWork, finishedWork.return);
            break;
          case 3:
            recursivelyTraversePassiveUnmountEffects(finishedWork);
            break;
          case 12:
            recursivelyTraversePassiveUnmountEffects(finishedWork);
            break;
          case 22:
            var instance = finishedWork.stateNode;
            null !== finishedWork.memoizedState && instance._visibility & 2 && (null === finishedWork.return || 13 !== finishedWork.return.tag) ? (instance._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(finishedWork)) : recursivelyTraversePassiveUnmountEffects(finishedWork);
            break;
          default:
            recursivelyTraversePassiveUnmountEffects(finishedWork);
        }
      }
      function recursivelyTraverseDisconnectPassiveEffects(parentFiber) {
        var deletions = parentFiber.deletions;
        if (0 !== (parentFiber.flags & 16)) {
          if (null !== deletions)
            for (var i = 0; i < deletions.length; i++) {
              var childToDelete = deletions[i];
              nextEffect = childToDelete;
              commitPassiveUnmountEffectsInsideOfDeletedTree_begin(
                childToDelete,
                parentFiber
              );
            }
          detachAlternateSiblings(parentFiber);
        }
        for (parentFiber = parentFiber.child; null !== parentFiber; ) {
          deletions = parentFiber;
          switch (deletions.tag) {
            case 0:
            case 11:
            case 15:
              commitHookEffectListUnmount(8, deletions, deletions.return);
              recursivelyTraverseDisconnectPassiveEffects(deletions);
              break;
            case 22:
              i = deletions.stateNode;
              i._visibility & 2 && (i._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(deletions));
              break;
            default:
              recursivelyTraverseDisconnectPassiveEffects(deletions);
          }
          parentFiber = parentFiber.sibling;
        }
      }
      function commitPassiveUnmountEffectsInsideOfDeletedTree_begin(deletedSubtreeRoot, nearestMountedAncestor) {
        for (; null !== nextEffect; ) {
          var fiber = nextEffect;
          switch (fiber.tag) {
            case 0:
            case 11:
            case 15:
              commitHookEffectListUnmount(8, fiber, nearestMountedAncestor);
              break;
            case 23:
            case 22:
              if (null !== fiber.memoizedState && null !== fiber.memoizedState.cachePool) {
                var cache3 = fiber.memoizedState.cachePool.pool;
                null != cache3 && cache3.refCount++;
              }
              break;
            case 24:
              releaseCache(fiber.memoizedState.cache);
          }
          cache3 = fiber.child;
          if (null !== cache3) cache3.return = fiber, nextEffect = cache3;
          else
            a: for (fiber = deletedSubtreeRoot; null !== nextEffect; ) {
              cache3 = nextEffect;
              var sibling = cache3.sibling, returnFiber = cache3.return;
              detachFiberAfterEffects(cache3);
              if (cache3 === fiber) {
                nextEffect = null;
                break a;
              }
              if (null !== sibling) {
                sibling.return = returnFiber;
                nextEffect = sibling;
                break a;
              }
              nextEffect = returnFiber;
            }
        }
      }
      var DefaultAsyncDispatcher = {
        getCacheForType: function(resourceType) {
          var cache3 = readContext(CacheContext), cacheForType = cache3.data.get(resourceType);
          void 0 === cacheForType && (cacheForType = resourceType(), cache3.data.set(resourceType, cacheForType));
          return cacheForType;
        },
        cacheSignal: function() {
          return readContext(CacheContext).controller.signal;
        }
      };
      var PossiblyWeakMap = "function" === typeof WeakMap ? WeakMap : Map;
      var executionContext = 0;
      var workInProgressRoot = null;
      var workInProgress = null;
      var workInProgressRootRenderLanes = 0;
      var workInProgressSuspendedReason = 0;
      var workInProgressThrownValue = null;
      var workInProgressRootDidSkipSuspendedSiblings = false;
      var workInProgressRootIsPrerendering = false;
      var workInProgressRootDidAttachPingListener = false;
      var entangledRenderLanes = 0;
      var workInProgressRootExitStatus = 0;
      var workInProgressRootSkippedLanes = 0;
      var workInProgressRootInterleavedUpdatedLanes = 0;
      var workInProgressRootPingedLanes = 0;
      var workInProgressDeferredLane = 0;
      var workInProgressSuspendedRetryLanes = 0;
      var workInProgressRootConcurrentErrors = null;
      var workInProgressRootRecoverableErrors = null;
      var workInProgressRootDidIncludeRecursiveRenderUpdate = false;
      var globalMostRecentFallbackTime = 0;
      var globalMostRecentTransitionTime = 0;
      var workInProgressRootRenderTargetTime = Infinity;
      var workInProgressTransitions = null;
      var legacyErrorBoundariesThatAlreadyFailed = null;
      var pendingEffectsStatus = 0;
      var pendingEffectsRoot = null;
      var pendingFinishedWork = null;
      var pendingEffectsLanes = 0;
      var pendingEffectsRemainingLanes = 0;
      var pendingPassiveTransitions = null;
      var pendingRecoverableErrors = null;
      var nestedUpdateCount = 0;
      var rootWithNestedUpdates = null;
      function requestUpdateLane() {
        return 0 !== (executionContext & 2) && 0 !== workInProgressRootRenderLanes ? workInProgressRootRenderLanes & -workInProgressRootRenderLanes : null !== ReactSharedInternals.T ? requestTransitionLane() : resolveUpdatePriority();
      }
      function requestDeferredLane() {
        if (0 === workInProgressDeferredLane)
          if (0 === (workInProgressRootRenderLanes & 536870912) || isHydrating) {
            var lane = nextTransitionDeferredLane;
            nextTransitionDeferredLane <<= 1;
            0 === (nextTransitionDeferredLane & 3932160) && (nextTransitionDeferredLane = 262144);
            workInProgressDeferredLane = lane;
          } else workInProgressDeferredLane = 536870912;
        lane = suspenseHandlerStackCursor.current;
        null !== lane && (lane.flags |= 32);
        return workInProgressDeferredLane;
      }
      function scheduleUpdateOnFiber(root2, fiber, lane) {
        if (root2 === workInProgressRoot && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root2.cancelPendingCommit)
          prepareFreshStack(root2, 0), markRootSuspended(
            root2,
            workInProgressRootRenderLanes,
            workInProgressDeferredLane,
            false
          );
        markRootUpdated$1(root2, lane);
        if (0 === (executionContext & 2) || root2 !== workInProgressRoot)
          root2 === workInProgressRoot && (0 === (executionContext & 2) && (workInProgressRootInterleavedUpdatedLanes |= lane), 4 === workInProgressRootExitStatus && markRootSuspended(
            root2,
            workInProgressRootRenderLanes,
            workInProgressDeferredLane,
            false
          )), ensureRootIsScheduled(root2);
      }
      function performWorkOnRoot(root$jscomp$0, lanes, forceSync) {
        if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
        var shouldTimeSlice = !forceSync && 0 === (lanes & 127) && 0 === (lanes & root$jscomp$0.expiredLanes) || checkIfRootIsPrerendering(root$jscomp$0, lanes), exitStatus = shouldTimeSlice ? renderRootConcurrent(root$jscomp$0, lanes) : renderRootSync(root$jscomp$0, lanes, true), renderWasConcurrent = shouldTimeSlice;
        do {
          if (0 === exitStatus) {
            workInProgressRootIsPrerendering && !shouldTimeSlice && markRootSuspended(root$jscomp$0, lanes, 0, false);
            break;
          } else {
            forceSync = root$jscomp$0.current.alternate;
            if (renderWasConcurrent && !isRenderConsistentWithExternalStores(forceSync)) {
              exitStatus = renderRootSync(root$jscomp$0, lanes, false);
              renderWasConcurrent = false;
              continue;
            }
            if (2 === exitStatus) {
              renderWasConcurrent = lanes;
              if (root$jscomp$0.errorRecoveryDisabledLanes & renderWasConcurrent)
                var JSCompiler_inline_result = 0;
              else
                JSCompiler_inline_result = root$jscomp$0.pendingLanes & -536870913, JSCompiler_inline_result = 0 !== JSCompiler_inline_result ? JSCompiler_inline_result : JSCompiler_inline_result & 536870912 ? 536870912 : 0;
              if (0 !== JSCompiler_inline_result) {
                lanes = JSCompiler_inline_result;
                a: {
                  var root2 = root$jscomp$0;
                  exitStatus = workInProgressRootConcurrentErrors;
                  var wasRootDehydrated = root2.current.memoizedState.isDehydrated;
                  wasRootDehydrated && (prepareFreshStack(root2, JSCompiler_inline_result).flags |= 256);
                  JSCompiler_inline_result = renderRootSync(
                    root2,
                    JSCompiler_inline_result,
                    false
                  );
                  if (2 !== JSCompiler_inline_result) {
                    if (workInProgressRootDidAttachPingListener && !wasRootDehydrated) {
                      root2.errorRecoveryDisabledLanes |= renderWasConcurrent;
                      workInProgressRootInterleavedUpdatedLanes |= renderWasConcurrent;
                      exitStatus = 4;
                      break a;
                    }
                    renderWasConcurrent = workInProgressRootRecoverableErrors;
                    workInProgressRootRecoverableErrors = exitStatus;
                    null !== renderWasConcurrent && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = renderWasConcurrent : workInProgressRootRecoverableErrors.push.apply(
                      workInProgressRootRecoverableErrors,
                      renderWasConcurrent
                    ));
                  }
                  exitStatus = JSCompiler_inline_result;
                }
                renderWasConcurrent = false;
                if (2 !== exitStatus) continue;
              }
            }
            if (1 === exitStatus) {
              prepareFreshStack(root$jscomp$0, 0);
              markRootSuspended(root$jscomp$0, lanes, 0, true);
              break;
            }
            a: {
              shouldTimeSlice = root$jscomp$0;
              renderWasConcurrent = exitStatus;
              switch (renderWasConcurrent) {
                case 0:
                case 1:
                  throw Error(formatProdErrorMessage(345));
                case 4:
                  if ((lanes & 4194048) !== lanes) break;
                case 6:
                  markRootSuspended(
                    shouldTimeSlice,
                    lanes,
                    workInProgressDeferredLane,
                    !workInProgressRootDidSkipSuspendedSiblings
                  );
                  break a;
                case 2:
                  workInProgressRootRecoverableErrors = null;
                  break;
                case 3:
                case 5:
                  break;
                default:
                  throw Error(formatProdErrorMessage(329));
              }
              if ((lanes & 62914560) === lanes && (exitStatus = globalMostRecentFallbackTime + 300 - now(), 10 < exitStatus)) {
                markRootSuspended(
                  shouldTimeSlice,
                  lanes,
                  workInProgressDeferredLane,
                  !workInProgressRootDidSkipSuspendedSiblings
                );
                if (0 !== getNextLanes(shouldTimeSlice, 0, true)) break a;
                pendingEffectsLanes = lanes;
                shouldTimeSlice.timeoutHandle = scheduleTimeout(
                  commitRootWhenReady.bind(
                    null,
                    shouldTimeSlice,
                    forceSync,
                    workInProgressRootRecoverableErrors,
                    workInProgressTransitions,
                    workInProgressRootDidIncludeRecursiveRenderUpdate,
                    lanes,
                    workInProgressDeferredLane,
                    workInProgressRootInterleavedUpdatedLanes,
                    workInProgressSuspendedRetryLanes,
                    workInProgressRootDidSkipSuspendedSiblings,
                    renderWasConcurrent,
                    "Throttled",
                    -0,
                    0
                  ),
                  exitStatus
                );
                break a;
              }
              commitRootWhenReady(
                shouldTimeSlice,
                forceSync,
                workInProgressRootRecoverableErrors,
                workInProgressTransitions,
                workInProgressRootDidIncludeRecursiveRenderUpdate,
                lanes,
                workInProgressDeferredLane,
                workInProgressRootInterleavedUpdatedLanes,
                workInProgressSuspendedRetryLanes,
                workInProgressRootDidSkipSuspendedSiblings,
                renderWasConcurrent,
                null,
                -0,
                0
              );
            }
          }
          break;
        } while (1);
        ensureRootIsScheduled(root$jscomp$0);
      }
      function commitRootWhenReady(root2, finishedWork, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, completedRenderStartTime, completedRenderEndTime) {
        root2.timeoutHandle = -1;
        suspendedCommitReason = finishedWork.subtreeFlags;
        if (suspendedCommitReason & 8192 || 16785408 === (suspendedCommitReason & 16785408)) {
          suspendedCommitReason = {
            stylesheets: null,
            count: 0,
            imgCount: 0,
            imgBytes: 0,
            suspenseyImages: [],
            waitingForImages: true,
            waitingForViewTransition: false,
            unsuspend: noop$1
          };
          accumulateSuspenseyCommitOnFiber(
            finishedWork,
            lanes,
            suspendedCommitReason
          );
          var timeoutOffset = (lanes & 62914560) === lanes ? globalMostRecentFallbackTime - now() : (lanes & 4194048) === lanes ? globalMostRecentTransitionTime - now() : 0;
          timeoutOffset = waitForCommitToBeReady(
            suspendedCommitReason,
            timeoutOffset
          );
          if (null !== timeoutOffset) {
            pendingEffectsLanes = lanes;
            root2.cancelPendingCommit = timeoutOffset(
              commitRoot.bind(
                null,
                root2,
                finishedWork,
                lanes,
                recoverableErrors,
                transitions,
                didIncludeRenderPhaseUpdate,
                spawnedLane,
                updatedLanes,
                suspendedRetryLanes,
                exitStatus,
                suspendedCommitReason,
                null,
                completedRenderStartTime,
                completedRenderEndTime
              )
            );
            markRootSuspended(root2, lanes, spawnedLane, !didSkipSuspendedSiblings);
            return;
          }
        }
        commitRoot(
          root2,
          finishedWork,
          lanes,
          recoverableErrors,
          transitions,
          didIncludeRenderPhaseUpdate,
          spawnedLane,
          updatedLanes,
          suspendedRetryLanes
        );
      }
      function isRenderConsistentWithExternalStores(finishedWork) {
        for (var node = finishedWork; ; ) {
          var tag = node.tag;
          if ((0 === tag || 11 === tag || 15 === tag) && node.flags & 16384 && (tag = node.updateQueue, null !== tag && (tag = tag.stores, null !== tag)))
            for (var i = 0; i < tag.length; i++) {
              var check = tag[i], getSnapshot = check.getSnapshot;
              check = check.value;
              try {
                if (!objectIs(getSnapshot(), check)) return false;
              } catch (error) {
                return false;
              }
            }
          tag = node.child;
          if (node.subtreeFlags & 16384 && null !== tag)
            tag.return = node, node = tag;
          else {
            if (node === finishedWork) break;
            for (; null === node.sibling; ) {
              if (null === node.return || node.return === finishedWork) return true;
              node = node.return;
            }
            node.sibling.return = node.return;
            node = node.sibling;
          }
        }
        return true;
      }
      function markRootSuspended(root2, suspendedLanes, spawnedLane, didAttemptEntireTree) {
        suspendedLanes &= ~workInProgressRootPingedLanes;
        suspendedLanes &= ~workInProgressRootInterleavedUpdatedLanes;
        root2.suspendedLanes |= suspendedLanes;
        root2.pingedLanes &= ~suspendedLanes;
        didAttemptEntireTree && (root2.warmLanes |= suspendedLanes);
        didAttemptEntireTree = root2.expirationTimes;
        for (var lanes = suspendedLanes; 0 < lanes; ) {
          var index$6 = 31 - clz32(lanes), lane = 1 << index$6;
          didAttemptEntireTree[index$6] = -1;
          lanes &= ~lane;
        }
        0 !== spawnedLane && markSpawnedDeferredLane(root2, spawnedLane, suspendedLanes);
      }
      function flushSyncWork$1() {
        return 0 === (executionContext & 6) ? (flushSyncWorkAcrossRoots_impl(0, false), false) : true;
      }
      function resetWorkInProgressStack() {
        if (null !== workInProgress) {
          if (0 === workInProgressSuspendedReason)
            var interruptedWork = workInProgress.return;
          else
            interruptedWork = workInProgress, lastContextDependency = currentlyRenderingFiber$1 = null, resetHooksOnUnwind(interruptedWork), thenableState$1 = null, thenableIndexCounter$1 = 0, interruptedWork = workInProgress;
          for (; null !== interruptedWork; )
            unwindInterruptedWork(interruptedWork.alternate, interruptedWork), interruptedWork = interruptedWork.return;
          workInProgress = null;
        }
      }
      function prepareFreshStack(root2, lanes) {
        var timeoutHandle = root2.timeoutHandle;
        -1 !== timeoutHandle && (root2.timeoutHandle = -1, cancelTimeout(timeoutHandle));
        timeoutHandle = root2.cancelPendingCommit;
        null !== timeoutHandle && (root2.cancelPendingCommit = null, timeoutHandle());
        pendingEffectsLanes = 0;
        resetWorkInProgressStack();
        workInProgressRoot = root2;
        workInProgress = timeoutHandle = createWorkInProgress(root2.current, null);
        workInProgressRootRenderLanes = lanes;
        workInProgressSuspendedReason = 0;
        workInProgressThrownValue = null;
        workInProgressRootDidSkipSuspendedSiblings = false;
        workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root2, lanes);
        workInProgressRootDidAttachPingListener = false;
        workInProgressSuspendedRetryLanes = workInProgressDeferredLane = workInProgressRootPingedLanes = workInProgressRootInterleavedUpdatedLanes = workInProgressRootSkippedLanes = workInProgressRootExitStatus = 0;
        workInProgressRootRecoverableErrors = workInProgressRootConcurrentErrors = null;
        workInProgressRootDidIncludeRecursiveRenderUpdate = false;
        0 !== (lanes & 8) && (lanes |= lanes & 32);
        var allEntangledLanes = root2.entangledLanes;
        if (0 !== allEntangledLanes)
          for (root2 = root2.entanglements, allEntangledLanes &= lanes; 0 < allEntangledLanes; ) {
            var index$4 = 31 - clz32(allEntangledLanes), lane = 1 << index$4;
            lanes |= root2[index$4];
            allEntangledLanes &= ~lane;
          }
        entangledRenderLanes = lanes;
        finishQueueingConcurrentUpdates();
        return timeoutHandle;
      }
      function handleThrow(root2, thrownValue) {
        currentlyRenderingFiber = null;
        ReactSharedInternals.H = ContextOnlyDispatcher;
        thrownValue === SuspenseException || thrownValue === SuspenseActionException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 3) : thrownValue === SuspenseyCommitException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 4) : workInProgressSuspendedReason = thrownValue === SelectiveHydrationException ? 8 : null !== thrownValue && "object" === typeof thrownValue && "function" === typeof thrownValue.then ? 6 : 1;
        workInProgressThrownValue = thrownValue;
        null === workInProgress && (workInProgressRootExitStatus = 1, logUncaughtError(
          root2,
          createCapturedValueAtFiber(thrownValue, root2.current)
        ));
      }
      function shouldRemainOnPreviousScreen() {
        var handler = suspenseHandlerStackCursor.current;
        return null === handler ? true : (workInProgressRootRenderLanes & 4194048) === workInProgressRootRenderLanes ? null === shellBoundary ? true : false : (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes || 0 !== (workInProgressRootRenderLanes & 536870912) ? handler === shellBoundary : false;
      }
      function pushDispatcher() {
        var prevDispatcher = ReactSharedInternals.H;
        ReactSharedInternals.H = ContextOnlyDispatcher;
        return null === prevDispatcher ? ContextOnlyDispatcher : prevDispatcher;
      }
      function pushAsyncDispatcher() {
        var prevAsyncDispatcher = ReactSharedInternals.A;
        ReactSharedInternals.A = DefaultAsyncDispatcher;
        return prevAsyncDispatcher;
      }
      function renderDidSuspendDelayIfPossible() {
        workInProgressRootExitStatus = 4;
        workInProgressRootDidSkipSuspendedSiblings || (workInProgressRootRenderLanes & 4194048) !== workInProgressRootRenderLanes && null !== suspenseHandlerStackCursor.current || (workInProgressRootIsPrerendering = true);
        0 === (workInProgressRootSkippedLanes & 134217727) && 0 === (workInProgressRootInterleavedUpdatedLanes & 134217727) || null === workInProgressRoot || markRootSuspended(
          workInProgressRoot,
          workInProgressRootRenderLanes,
          workInProgressDeferredLane,
          false
        );
      }
      function renderRootSync(root2, lanes, shouldYieldForPrerendering) {
        var prevExecutionContext = executionContext;
        executionContext |= 2;
        var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
        if (workInProgressRoot !== root2 || workInProgressRootRenderLanes !== lanes)
          workInProgressTransitions = null, prepareFreshStack(root2, lanes);
        lanes = false;
        var exitStatus = workInProgressRootExitStatus;
        a: do
          try {
            if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
              var unitOfWork = workInProgress, thrownValue = workInProgressThrownValue;
              switch (workInProgressSuspendedReason) {
                case 8:
                  resetWorkInProgressStack();
                  exitStatus = 6;
                  break a;
                case 3:
                case 2:
                case 9:
                case 6:
                  null === suspenseHandlerStackCursor.current && (lanes = true);
                  var reason = workInProgressSuspendedReason;
                  workInProgressSuspendedReason = 0;
                  workInProgressThrownValue = null;
                  throwAndUnwindWorkLoop(root2, unitOfWork, thrownValue, reason);
                  if (shouldYieldForPrerendering && workInProgressRootIsPrerendering) {
                    exitStatus = 0;
                    break a;
                  }
                  break;
                default:
                  reason = workInProgressSuspendedReason, workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root2, unitOfWork, thrownValue, reason);
              }
            }
            workLoopSync();
            exitStatus = workInProgressRootExitStatus;
            break;
          } catch (thrownValue$165) {
            handleThrow(root2, thrownValue$165);
          }
        while (1);
        lanes && root2.shellSuspendCounter++;
        lastContextDependency = currentlyRenderingFiber$1 = null;
        executionContext = prevExecutionContext;
        ReactSharedInternals.H = prevDispatcher;
        ReactSharedInternals.A = prevAsyncDispatcher;
        null === workInProgress && (workInProgressRoot = null, workInProgressRootRenderLanes = 0, finishQueueingConcurrentUpdates());
        return exitStatus;
      }
      function workLoopSync() {
        for (; null !== workInProgress; ) performUnitOfWork(workInProgress);
      }
      function renderRootConcurrent(root2, lanes) {
        var prevExecutionContext = executionContext;
        executionContext |= 2;
        var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
        workInProgressRoot !== root2 || workInProgressRootRenderLanes !== lanes ? (workInProgressTransitions = null, workInProgressRootRenderTargetTime = now() + 500, prepareFreshStack(root2, lanes)) : workInProgressRootIsPrerendering = checkIfRootIsPrerendering(
          root2,
          lanes
        );
        a: do
          try {
            if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
              lanes = workInProgress;
              var thrownValue = workInProgressThrownValue;
              b: switch (workInProgressSuspendedReason) {
                case 1:
                  workInProgressSuspendedReason = 0;
                  workInProgressThrownValue = null;
                  throwAndUnwindWorkLoop(root2, lanes, thrownValue, 1);
                  break;
                case 2:
                case 9:
                  if (isThenableResolved(thrownValue)) {
                    workInProgressSuspendedReason = 0;
                    workInProgressThrownValue = null;
                    replaySuspendedUnitOfWork(lanes);
                    break;
                  }
                  lanes = function() {
                    2 !== workInProgressSuspendedReason && 9 !== workInProgressSuspendedReason || workInProgressRoot !== root2 || (workInProgressSuspendedReason = 7);
                    ensureRootIsScheduled(root2);
                  };
                  thrownValue.then(lanes, lanes);
                  break a;
                case 3:
                  workInProgressSuspendedReason = 7;
                  break a;
                case 4:
                  workInProgressSuspendedReason = 5;
                  break a;
                case 7:
                  isThenableResolved(thrownValue) ? (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, replaySuspendedUnitOfWork(lanes)) : (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root2, lanes, thrownValue, 7));
                  break;
                case 5:
                  var resource = null;
                  switch (workInProgress.tag) {
                    case 26:
                      resource = workInProgress.memoizedState;
                    case 5:
                    case 27:
                      var hostFiber = workInProgress;
                      if (resource ? preloadResource(resource) : hostFiber.stateNode.complete) {
                        workInProgressSuspendedReason = 0;
                        workInProgressThrownValue = null;
                        var sibling = hostFiber.sibling;
                        if (null !== sibling) workInProgress = sibling;
                        else {
                          var returnFiber = hostFiber.return;
                          null !== returnFiber ? (workInProgress = returnFiber, completeUnitOfWork(returnFiber)) : workInProgress = null;
                        }
                        break b;
                      }
                  }
                  workInProgressSuspendedReason = 0;
                  workInProgressThrownValue = null;
                  throwAndUnwindWorkLoop(root2, lanes, thrownValue, 5);
                  break;
                case 6:
                  workInProgressSuspendedReason = 0;
                  workInProgressThrownValue = null;
                  throwAndUnwindWorkLoop(root2, lanes, thrownValue, 6);
                  break;
                case 8:
                  resetWorkInProgressStack();
                  workInProgressRootExitStatus = 6;
                  break a;
                default:
                  throw Error(formatProdErrorMessage(462));
              }
            }
            workLoopConcurrentByScheduler();
            break;
          } catch (thrownValue$167) {
            handleThrow(root2, thrownValue$167);
          }
        while (1);
        lastContextDependency = currentlyRenderingFiber$1 = null;
        ReactSharedInternals.H = prevDispatcher;
        ReactSharedInternals.A = prevAsyncDispatcher;
        executionContext = prevExecutionContext;
        if (null !== workInProgress) return 0;
        workInProgressRoot = null;
        workInProgressRootRenderLanes = 0;
        finishQueueingConcurrentUpdates();
        return workInProgressRootExitStatus;
      }
      function workLoopConcurrentByScheduler() {
        for (; null !== workInProgress && !shouldYield(); )
          performUnitOfWork(workInProgress);
      }
      function performUnitOfWork(unitOfWork) {
        var next = beginWork(unitOfWork.alternate, unitOfWork, entangledRenderLanes);
        unitOfWork.memoizedProps = unitOfWork.pendingProps;
        null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
      }
      function replaySuspendedUnitOfWork(unitOfWork) {
        var next = unitOfWork;
        var current = next.alternate;
        switch (next.tag) {
          case 15:
          case 0:
            next = replayFunctionComponent(
              current,
              next,
              next.pendingProps,
              next.type,
              void 0,
              workInProgressRootRenderLanes
            );
            break;
          case 11:
            next = replayFunctionComponent(
              current,
              next,
              next.pendingProps,
              next.type.render,
              next.ref,
              workInProgressRootRenderLanes
            );
            break;
          case 5:
            resetHooksOnUnwind(next);
          default:
            unwindInterruptedWork(current, next), next = workInProgress = resetWorkInProgress(next, entangledRenderLanes), next = beginWork(current, next, entangledRenderLanes);
        }
        unitOfWork.memoizedProps = unitOfWork.pendingProps;
        null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
      }
      function throwAndUnwindWorkLoop(root2, unitOfWork, thrownValue, suspendedReason) {
        lastContextDependency = currentlyRenderingFiber$1 = null;
        resetHooksOnUnwind(unitOfWork);
        thenableState$1 = null;
        thenableIndexCounter$1 = 0;
        var returnFiber = unitOfWork.return;
        try {
          if (throwException(
            root2,
            returnFiber,
            unitOfWork,
            thrownValue,
            workInProgressRootRenderLanes
          )) {
            workInProgressRootExitStatus = 1;
            logUncaughtError(
              root2,
              createCapturedValueAtFiber(thrownValue, root2.current)
            );
            workInProgress = null;
            return;
          }
        } catch (error) {
          if (null !== returnFiber) throw workInProgress = returnFiber, error;
          workInProgressRootExitStatus = 1;
          logUncaughtError(
            root2,
            createCapturedValueAtFiber(thrownValue, root2.current)
          );
          workInProgress = null;
          return;
        }
        if (unitOfWork.flags & 32768) {
          if (isHydrating || 1 === suspendedReason) root2 = true;
          else if (workInProgressRootIsPrerendering || 0 !== (workInProgressRootRenderLanes & 536870912))
            root2 = false;
          else if (workInProgressRootDidSkipSuspendedSiblings = root2 = true, 2 === suspendedReason || 9 === suspendedReason || 3 === suspendedReason || 6 === suspendedReason)
            suspendedReason = suspenseHandlerStackCursor.current, null !== suspendedReason && 13 === suspendedReason.tag && (suspendedReason.flags |= 16384);
          unwindUnitOfWork(unitOfWork, root2);
        } else completeUnitOfWork(unitOfWork);
      }
      function completeUnitOfWork(unitOfWork) {
        var completedWork = unitOfWork;
        do {
          if (0 !== (completedWork.flags & 32768)) {
            unwindUnitOfWork(
              completedWork,
              workInProgressRootDidSkipSuspendedSiblings
            );
            return;
          }
          unitOfWork = completedWork.return;
          var next = completeWork(
            completedWork.alternate,
            completedWork,
            entangledRenderLanes
          );
          if (null !== next) {
            workInProgress = next;
            return;
          }
          completedWork = completedWork.sibling;
          if (null !== completedWork) {
            workInProgress = completedWork;
            return;
          }
          workInProgress = completedWork = unitOfWork;
        } while (null !== completedWork);
        0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 5);
      }
      function unwindUnitOfWork(unitOfWork, skipSiblings) {
        do {
          var next = unwindWork(unitOfWork.alternate, unitOfWork);
          if (null !== next) {
            next.flags &= 32767;
            workInProgress = next;
            return;
          }
          next = unitOfWork.return;
          null !== next && (next.flags |= 32768, next.subtreeFlags = 0, next.deletions = null);
          if (!skipSiblings && (unitOfWork = unitOfWork.sibling, null !== unitOfWork)) {
            workInProgress = unitOfWork;
            return;
          }
          workInProgress = unitOfWork = next;
        } while (null !== unitOfWork);
        workInProgressRootExitStatus = 6;
        workInProgress = null;
      }
      function commitRoot(root2, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes) {
        root2.cancelPendingCommit = null;
        do
          flushPendingEffects();
        while (0 !== pendingEffectsStatus);
        if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
        if (null !== finishedWork) {
          if (finishedWork === root2.current) throw Error(formatProdErrorMessage(177));
          didIncludeRenderPhaseUpdate = finishedWork.lanes | finishedWork.childLanes;
          didIncludeRenderPhaseUpdate |= concurrentlyUpdatedLanes;
          markRootFinished(
            root2,
            lanes,
            didIncludeRenderPhaseUpdate,
            spawnedLane,
            updatedLanes,
            suspendedRetryLanes
          );
          root2 === workInProgressRoot && (workInProgress = workInProgressRoot = null, workInProgressRootRenderLanes = 0);
          pendingFinishedWork = finishedWork;
          pendingEffectsRoot = root2;
          pendingEffectsLanes = lanes;
          pendingEffectsRemainingLanes = didIncludeRenderPhaseUpdate;
          pendingPassiveTransitions = transitions;
          pendingRecoverableErrors = recoverableErrors;
          0 !== (finishedWork.subtreeFlags & 10256) || 0 !== (finishedWork.flags & 10256) ? (root2.callbackNode = null, root2.callbackPriority = 0, scheduleCallback$1(NormalPriority$1, function() {
            flushPassiveEffects();
            return null;
          })) : (root2.callbackNode = null, root2.callbackPriority = 0);
          recoverableErrors = 0 !== (finishedWork.flags & 13878);
          if (0 !== (finishedWork.subtreeFlags & 13878) || recoverableErrors) {
            recoverableErrors = ReactSharedInternals.T;
            ReactSharedInternals.T = null;
            transitions = ReactDOMSharedInternals.p;
            ReactDOMSharedInternals.p = 2;
            spawnedLane = executionContext;
            executionContext |= 4;
            try {
              commitBeforeMutationEffects(root2, finishedWork, lanes);
            } finally {
              executionContext = spawnedLane, ReactDOMSharedInternals.p = transitions, ReactSharedInternals.T = recoverableErrors;
            }
          }
          pendingEffectsStatus = 1;
          flushMutationEffects();
          flushLayoutEffects();
          flushSpawnedWork();
        }
      }
      function flushMutationEffects() {
        if (1 === pendingEffectsStatus) {
          pendingEffectsStatus = 0;
          var root2 = pendingEffectsRoot, finishedWork = pendingFinishedWork, rootMutationHasEffect = 0 !== (finishedWork.flags & 13878);
          if (0 !== (finishedWork.subtreeFlags & 13878) || rootMutationHasEffect) {
            rootMutationHasEffect = ReactSharedInternals.T;
            ReactSharedInternals.T = null;
            var previousPriority = ReactDOMSharedInternals.p;
            ReactDOMSharedInternals.p = 2;
            var prevExecutionContext = executionContext;
            executionContext |= 4;
            try {
              commitMutationEffectsOnFiber(finishedWork, root2);
              var priorSelectionInformation = selectionInformation, curFocusedElem = getActiveElementDeep(root2.containerInfo), priorFocusedElem = priorSelectionInformation.focusedElem, priorSelectionRange = priorSelectionInformation.selectionRange;
              if (curFocusedElem !== priorFocusedElem && priorFocusedElem && priorFocusedElem.ownerDocument && containsNode(
                priorFocusedElem.ownerDocument.documentElement,
                priorFocusedElem
              )) {
                if (null !== priorSelectionRange && hasSelectionCapabilities(priorFocusedElem)) {
                  var start = priorSelectionRange.start, end = priorSelectionRange.end;
                  void 0 === end && (end = start);
                  if ("selectionStart" in priorFocusedElem)
                    priorFocusedElem.selectionStart = start, priorFocusedElem.selectionEnd = Math.min(
                      end,
                      priorFocusedElem.value.length
                    );
                  else {
                    var doc = priorFocusedElem.ownerDocument || document, win = doc && doc.defaultView || window;
                    if (win.getSelection) {
                      var selection = win.getSelection(), length = priorFocusedElem.textContent.length, start$jscomp$0 = Math.min(priorSelectionRange.start, length), end$jscomp$0 = void 0 === priorSelectionRange.end ? start$jscomp$0 : Math.min(priorSelectionRange.end, length);
                      !selection.extend && start$jscomp$0 > end$jscomp$0 && (curFocusedElem = end$jscomp$0, end$jscomp$0 = start$jscomp$0, start$jscomp$0 = curFocusedElem);
                      var startMarker = getNodeForCharacterOffset(
                        priorFocusedElem,
                        start$jscomp$0
                      ), endMarker = getNodeForCharacterOffset(
                        priorFocusedElem,
                        end$jscomp$0
                      );
                      if (startMarker && endMarker && (1 !== selection.rangeCount || selection.anchorNode !== startMarker.node || selection.anchorOffset !== startMarker.offset || selection.focusNode !== endMarker.node || selection.focusOffset !== endMarker.offset)) {
                        var range = doc.createRange();
                        range.setStart(startMarker.node, startMarker.offset);
                        selection.removeAllRanges();
                        start$jscomp$0 > end$jscomp$0 ? (selection.addRange(range), selection.extend(endMarker.node, endMarker.offset)) : (range.setEnd(endMarker.node, endMarker.offset), selection.addRange(range));
                      }
                    }
                  }
                }
                doc = [];
                for (selection = priorFocusedElem; selection = selection.parentNode; )
                  1 === selection.nodeType && doc.push({
                    element: selection,
                    left: selection.scrollLeft,
                    top: selection.scrollTop
                  });
                "function" === typeof priorFocusedElem.focus && priorFocusedElem.focus();
                for (priorFocusedElem = 0; priorFocusedElem < doc.length; priorFocusedElem++) {
                  var info = doc[priorFocusedElem];
                  info.element.scrollLeft = info.left;
                  info.element.scrollTop = info.top;
                }
              }
              _enabled = !!eventsEnabled;
              selectionInformation = eventsEnabled = null;
            } finally {
              executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootMutationHasEffect;
            }
          }
          root2.current = finishedWork;
          pendingEffectsStatus = 2;
        }
      }
      function flushLayoutEffects() {
        if (2 === pendingEffectsStatus) {
          pendingEffectsStatus = 0;
          var root2 = pendingEffectsRoot, finishedWork = pendingFinishedWork, rootHasLayoutEffect = 0 !== (finishedWork.flags & 8772);
          if (0 !== (finishedWork.subtreeFlags & 8772) || rootHasLayoutEffect) {
            rootHasLayoutEffect = ReactSharedInternals.T;
            ReactSharedInternals.T = null;
            var previousPriority = ReactDOMSharedInternals.p;
            ReactDOMSharedInternals.p = 2;
            var prevExecutionContext = executionContext;
            executionContext |= 4;
            try {
              commitLayoutEffectOnFiber(root2, finishedWork.alternate, finishedWork);
            } finally {
              executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootHasLayoutEffect;
            }
          }
          pendingEffectsStatus = 3;
        }
      }
      function flushSpawnedWork() {
        if (4 === pendingEffectsStatus || 3 === pendingEffectsStatus) {
          pendingEffectsStatus = 0;
          requestPaint();
          var root2 = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, recoverableErrors = pendingRecoverableErrors;
          0 !== (finishedWork.subtreeFlags & 10256) || 0 !== (finishedWork.flags & 10256) ? pendingEffectsStatus = 5 : (pendingEffectsStatus = 0, pendingFinishedWork = pendingEffectsRoot = null, releaseRootPooledCache(root2, root2.pendingLanes));
          var remainingLanes = root2.pendingLanes;
          0 === remainingLanes && (legacyErrorBoundariesThatAlreadyFailed = null);
          lanesToEventPriority(lanes);
          finishedWork = finishedWork.stateNode;
          if (injectedHook && "function" === typeof injectedHook.onCommitFiberRoot)
            try {
              injectedHook.onCommitFiberRoot(
                rendererID,
                finishedWork,
                void 0,
                128 === (finishedWork.current.flags & 128)
              );
            } catch (err) {
            }
          if (null !== recoverableErrors) {
            finishedWork = ReactSharedInternals.T;
            remainingLanes = ReactDOMSharedInternals.p;
            ReactDOMSharedInternals.p = 2;
            ReactSharedInternals.T = null;
            try {
              for (var onRecoverableError = root2.onRecoverableError, i = 0; i < recoverableErrors.length; i++) {
                var recoverableError = recoverableErrors[i];
                onRecoverableError(recoverableError.value, {
                  componentStack: recoverableError.stack
                });
              }
            } finally {
              ReactSharedInternals.T = finishedWork, ReactDOMSharedInternals.p = remainingLanes;
            }
          }
          0 !== (pendingEffectsLanes & 3) && flushPendingEffects();
          ensureRootIsScheduled(root2);
          remainingLanes = root2.pendingLanes;
          0 !== (lanes & 261930) && 0 !== (remainingLanes & 42) ? root2 === rootWithNestedUpdates ? nestedUpdateCount++ : (nestedUpdateCount = 0, rootWithNestedUpdates = root2) : nestedUpdateCount = 0;
          flushSyncWorkAcrossRoots_impl(0, false);
        }
      }
      function releaseRootPooledCache(root2, remainingLanes) {
        0 === (root2.pooledCacheLanes &= remainingLanes) && (remainingLanes = root2.pooledCache, null != remainingLanes && (root2.pooledCache = null, releaseCache(remainingLanes)));
      }
      function flushPendingEffects() {
        flushMutationEffects();
        flushLayoutEffects();
        flushSpawnedWork();
        return flushPassiveEffects();
      }
      function flushPassiveEffects() {
        if (5 !== pendingEffectsStatus) return false;
        var root2 = pendingEffectsRoot, remainingLanes = pendingEffectsRemainingLanes;
        pendingEffectsRemainingLanes = 0;
        var renderPriority = lanesToEventPriority(pendingEffectsLanes), prevTransition = ReactSharedInternals.T, previousPriority = ReactDOMSharedInternals.p;
        try {
          ReactDOMSharedInternals.p = 32 > renderPriority ? 32 : renderPriority;
          ReactSharedInternals.T = null;
          renderPriority = pendingPassiveTransitions;
          pendingPassiveTransitions = null;
          var root$jscomp$0 = pendingEffectsRoot, lanes = pendingEffectsLanes;
          pendingEffectsStatus = 0;
          pendingFinishedWork = pendingEffectsRoot = null;
          pendingEffectsLanes = 0;
          if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(331));
          var prevExecutionContext = executionContext;
          executionContext |= 4;
          commitPassiveUnmountOnFiber(root$jscomp$0.current);
          commitPassiveMountOnFiber(
            root$jscomp$0,
            root$jscomp$0.current,
            lanes,
            renderPriority
          );
          executionContext = prevExecutionContext;
          flushSyncWorkAcrossRoots_impl(0, false);
          if (injectedHook && "function" === typeof injectedHook.onPostCommitFiberRoot)
            try {
              injectedHook.onPostCommitFiberRoot(rendererID, root$jscomp$0);
            } catch (err) {
            }
          return true;
        } finally {
          ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition, releaseRootPooledCache(root2, remainingLanes);
        }
      }
      function captureCommitPhaseErrorOnRoot(rootFiber, sourceFiber, error) {
        sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
        sourceFiber = createRootErrorUpdate(rootFiber.stateNode, sourceFiber, 2);
        rootFiber = enqueueUpdate(rootFiber, sourceFiber, 2);
        null !== rootFiber && (markRootUpdated$1(rootFiber, 2), ensureRootIsScheduled(rootFiber));
      }
      function captureCommitPhaseError(sourceFiber, nearestMountedAncestor, error) {
        if (3 === sourceFiber.tag)
          captureCommitPhaseErrorOnRoot(sourceFiber, sourceFiber, error);
        else
          for (; null !== nearestMountedAncestor; ) {
            if (3 === nearestMountedAncestor.tag) {
              captureCommitPhaseErrorOnRoot(
                nearestMountedAncestor,
                sourceFiber,
                error
              );
              break;
            } else if (1 === nearestMountedAncestor.tag) {
              var instance = nearestMountedAncestor.stateNode;
              if ("function" === typeof nearestMountedAncestor.type.getDerivedStateFromError || "function" === typeof instance.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(instance))) {
                sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
                error = createClassErrorUpdate(2);
                instance = enqueueUpdate(nearestMountedAncestor, error, 2);
                null !== instance && (initializeClassErrorUpdate(
                  error,
                  instance,
                  nearestMountedAncestor,
                  sourceFiber
                ), markRootUpdated$1(instance, 2), ensureRootIsScheduled(instance));
                break;
              }
            }
            nearestMountedAncestor = nearestMountedAncestor.return;
          }
      }
      function attachPingListener(root2, wakeable, lanes) {
        var pingCache = root2.pingCache;
        if (null === pingCache) {
          pingCache = root2.pingCache = new PossiblyWeakMap();
          var threadIDs = /* @__PURE__ */ new Set();
          pingCache.set(wakeable, threadIDs);
        } else
          threadIDs = pingCache.get(wakeable), void 0 === threadIDs && (threadIDs = /* @__PURE__ */ new Set(), pingCache.set(wakeable, threadIDs));
        threadIDs.has(lanes) || (workInProgressRootDidAttachPingListener = true, threadIDs.add(lanes), root2 = pingSuspendedRoot.bind(null, root2, wakeable, lanes), wakeable.then(root2, root2));
      }
      function pingSuspendedRoot(root2, wakeable, pingedLanes) {
        var pingCache = root2.pingCache;
        null !== pingCache && pingCache.delete(wakeable);
        root2.pingedLanes |= root2.suspendedLanes & pingedLanes;
        root2.warmLanes &= ~pingedLanes;
        workInProgressRoot === root2 && (workInProgressRootRenderLanes & pingedLanes) === pingedLanes && (4 === workInProgressRootExitStatus || 3 === workInProgressRootExitStatus && (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes && 300 > now() - globalMostRecentFallbackTime ? 0 === (executionContext & 2) && prepareFreshStack(root2, 0) : workInProgressRootPingedLanes |= pingedLanes, workInProgressSuspendedRetryLanes === workInProgressRootRenderLanes && (workInProgressSuspendedRetryLanes = 0));
        ensureRootIsScheduled(root2);
      }
      function retryTimedOutBoundary(boundaryFiber, retryLane) {
        0 === retryLane && (retryLane = claimNextRetryLane());
        boundaryFiber = enqueueConcurrentRenderForLane(boundaryFiber, retryLane);
        null !== boundaryFiber && (markRootUpdated$1(boundaryFiber, retryLane), ensureRootIsScheduled(boundaryFiber));
      }
      function retryDehydratedSuspenseBoundary(boundaryFiber) {
        var suspenseState = boundaryFiber.memoizedState, retryLane = 0;
        null !== suspenseState && (retryLane = suspenseState.retryLane);
        retryTimedOutBoundary(boundaryFiber, retryLane);
      }
      function resolveRetryWakeable(boundaryFiber, wakeable) {
        var retryLane = 0;
        switch (boundaryFiber.tag) {
          case 31:
          case 13:
            var retryCache = boundaryFiber.stateNode;
            var suspenseState = boundaryFiber.memoizedState;
            null !== suspenseState && (retryLane = suspenseState.retryLane);
            break;
          case 19:
            retryCache = boundaryFiber.stateNode;
            break;
          case 22:
            retryCache = boundaryFiber.stateNode._retryCache;
            break;
          default:
            throw Error(formatProdErrorMessage(314));
        }
        null !== retryCache && retryCache.delete(wakeable);
        retryTimedOutBoundary(boundaryFiber, retryLane);
      }
      function scheduleCallback$1(priorityLevel, callback) {
        return scheduleCallback$3(priorityLevel, callback);
      }
      var firstScheduledRoot = null;
      var lastScheduledRoot = null;
      var didScheduleMicrotask = false;
      var mightHavePendingSyncWork = false;
      var isFlushingWork = false;
      var currentEventTransitionLane = 0;
      function ensureRootIsScheduled(root2) {
        root2 !== lastScheduledRoot && null === root2.next && (null === lastScheduledRoot ? firstScheduledRoot = lastScheduledRoot = root2 : lastScheduledRoot = lastScheduledRoot.next = root2);
        mightHavePendingSyncWork = true;
        didScheduleMicrotask || (didScheduleMicrotask = true, scheduleImmediateRootScheduleTask());
      }
      function flushSyncWorkAcrossRoots_impl(syncTransitionLanes, onlyLegacy) {
        if (!isFlushingWork && mightHavePendingSyncWork) {
          isFlushingWork = true;
          do {
            var didPerformSomeWork = false;
            for (var root$170 = firstScheduledRoot; null !== root$170; ) {
              if (!onlyLegacy)
                if (0 !== syncTransitionLanes) {
                  var pendingLanes = root$170.pendingLanes;
                  if (0 === pendingLanes) var JSCompiler_inline_result = 0;
                  else {
                    var suspendedLanes = root$170.suspendedLanes, pingedLanes = root$170.pingedLanes;
                    JSCompiler_inline_result = (1 << 31 - clz32(42 | syncTransitionLanes) + 1) - 1;
                    JSCompiler_inline_result &= pendingLanes & ~(suspendedLanes & ~pingedLanes);
                    JSCompiler_inline_result = JSCompiler_inline_result & 201326741 ? JSCompiler_inline_result & 201326741 | 1 : JSCompiler_inline_result ? JSCompiler_inline_result | 2 : 0;
                  }
                  0 !== JSCompiler_inline_result && (didPerformSomeWork = true, performSyncWorkOnRoot(root$170, JSCompiler_inline_result));
                } else
                  JSCompiler_inline_result = workInProgressRootRenderLanes, JSCompiler_inline_result = getNextLanes(
                    root$170,
                    root$170 === workInProgressRoot ? JSCompiler_inline_result : 0,
                    null !== root$170.cancelPendingCommit || -1 !== root$170.timeoutHandle
                  ), 0 === (JSCompiler_inline_result & 3) || checkIfRootIsPrerendering(root$170, JSCompiler_inline_result) || (didPerformSomeWork = true, performSyncWorkOnRoot(root$170, JSCompiler_inline_result));
              root$170 = root$170.next;
            }
          } while (didPerformSomeWork);
          isFlushingWork = false;
        }
      }
      function processRootScheduleInImmediateTask() {
        processRootScheduleInMicrotask();
      }
      function processRootScheduleInMicrotask() {
        mightHavePendingSyncWork = didScheduleMicrotask = false;
        var syncTransitionLanes = 0;
        0 !== currentEventTransitionLane && shouldAttemptEagerTransition() && (syncTransitionLanes = currentEventTransitionLane);
        for (var currentTime = now(), prev = null, root2 = firstScheduledRoot; null !== root2; ) {
          var next = root2.next, nextLanes = scheduleTaskForRootDuringMicrotask(root2, currentTime);
          if (0 === nextLanes)
            root2.next = null, null === prev ? firstScheduledRoot = next : prev.next = next, null === next && (lastScheduledRoot = prev);
          else if (prev = root2, 0 !== syncTransitionLanes || 0 !== (nextLanes & 3))
            mightHavePendingSyncWork = true;
          root2 = next;
        }
        0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus || flushSyncWorkAcrossRoots_impl(syncTransitionLanes, false);
        0 !== currentEventTransitionLane && (currentEventTransitionLane = 0);
      }
      function scheduleTaskForRootDuringMicrotask(root2, currentTime) {
        for (var suspendedLanes = root2.suspendedLanes, pingedLanes = root2.pingedLanes, expirationTimes = root2.expirationTimes, lanes = root2.pendingLanes & -62914561; 0 < lanes; ) {
          var index$5 = 31 - clz32(lanes), lane = 1 << index$5, expirationTime = expirationTimes[index$5];
          if (-1 === expirationTime) {
            if (0 === (lane & suspendedLanes) || 0 !== (lane & pingedLanes))
              expirationTimes[index$5] = computeExpirationTime(lane, currentTime);
          } else expirationTime <= currentTime && (root2.expiredLanes |= lane);
          lanes &= ~lane;
        }
        currentTime = workInProgressRoot;
        suspendedLanes = workInProgressRootRenderLanes;
        suspendedLanes = getNextLanes(
          root2,
          root2 === currentTime ? suspendedLanes : 0,
          null !== root2.cancelPendingCommit || -1 !== root2.timeoutHandle
        );
        pingedLanes = root2.callbackNode;
        if (0 === suspendedLanes || root2 === currentTime && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root2.cancelPendingCommit)
          return null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes), root2.callbackNode = null, root2.callbackPriority = 0;
        if (0 === (suspendedLanes & 3) || checkIfRootIsPrerendering(root2, suspendedLanes)) {
          currentTime = suspendedLanes & -suspendedLanes;
          if (currentTime === root2.callbackPriority) return currentTime;
          null !== pingedLanes && cancelCallback$1(pingedLanes);
          switch (lanesToEventPriority(suspendedLanes)) {
            case 2:
            case 8:
              suspendedLanes = UserBlockingPriority;
              break;
            case 32:
              suspendedLanes = NormalPriority$1;
              break;
            case 268435456:
              suspendedLanes = IdlePriority;
              break;
            default:
              suspendedLanes = NormalPriority$1;
          }
          pingedLanes = performWorkOnRootViaSchedulerTask.bind(null, root2);
          suspendedLanes = scheduleCallback$3(suspendedLanes, pingedLanes);
          root2.callbackPriority = currentTime;
          root2.callbackNode = suspendedLanes;
          return currentTime;
        }
        null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes);
        root2.callbackPriority = 2;
        root2.callbackNode = null;
        return 2;
      }
      function performWorkOnRootViaSchedulerTask(root2, didTimeout) {
        if (0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus)
          return root2.callbackNode = null, root2.callbackPriority = 0, null;
        var originalCallbackNode = root2.callbackNode;
        if (flushPendingEffects() && root2.callbackNode !== originalCallbackNode)
          return null;
        var workInProgressRootRenderLanes$jscomp$0 = workInProgressRootRenderLanes;
        workInProgressRootRenderLanes$jscomp$0 = getNextLanes(
          root2,
          root2 === workInProgressRoot ? workInProgressRootRenderLanes$jscomp$0 : 0,
          null !== root2.cancelPendingCommit || -1 !== root2.timeoutHandle
        );
        if (0 === workInProgressRootRenderLanes$jscomp$0) return null;
        performWorkOnRoot(root2, workInProgressRootRenderLanes$jscomp$0, didTimeout);
        scheduleTaskForRootDuringMicrotask(root2, now());
        return null != root2.callbackNode && root2.callbackNode === originalCallbackNode ? performWorkOnRootViaSchedulerTask.bind(null, root2) : null;
      }
      function performSyncWorkOnRoot(root2, lanes) {
        if (flushPendingEffects()) return null;
        performWorkOnRoot(root2, lanes, true);
      }
      function scheduleImmediateRootScheduleTask() {
        scheduleMicrotask(function() {
          0 !== (executionContext & 6) ? scheduleCallback$3(
            ImmediatePriority,
            processRootScheduleInImmediateTask
          ) : processRootScheduleInMicrotask();
        });
      }
      function requestTransitionLane() {
        if (0 === currentEventTransitionLane) {
          var actionScopeLane = currentEntangledLane;
          0 === actionScopeLane && (actionScopeLane = nextTransitionUpdateLane, nextTransitionUpdateLane <<= 1, 0 === (nextTransitionUpdateLane & 261888) && (nextTransitionUpdateLane = 256));
          currentEventTransitionLane = actionScopeLane;
        }
        return currentEventTransitionLane;
      }
      function coerceFormActionProp(actionProp) {
        return null == actionProp || "symbol" === typeof actionProp || "boolean" === typeof actionProp ? null : "function" === typeof actionProp ? actionProp : sanitizeURL("" + actionProp);
      }
      function createFormDataWithSubmitter(form, submitter) {
        var temp = submitter.ownerDocument.createElement("input");
        temp.name = submitter.name;
        temp.value = submitter.value;
        form.id && temp.setAttribute("form", form.id);
        submitter.parentNode.insertBefore(temp, submitter);
        form = new FormData(form);
        temp.parentNode.removeChild(temp);
        return form;
      }
      function extractEvents$1(dispatchQueue, domEventName, maybeTargetInst, nativeEvent, nativeEventTarget) {
        if ("submit" === domEventName && maybeTargetInst && maybeTargetInst.stateNode === nativeEventTarget) {
          var action = coerceFormActionProp(
            (nativeEventTarget[internalPropsKey] || null).action
          ), submitter = nativeEvent.submitter;
          submitter && (domEventName = (domEventName = submitter[internalPropsKey] || null) ? coerceFormActionProp(domEventName.formAction) : submitter.getAttribute("formAction"), null !== domEventName && (action = domEventName, submitter = null));
          var event = new SyntheticEvent(
            "action",
            "action",
            null,
            nativeEvent,
            nativeEventTarget
          );
          dispatchQueue.push({
            event,
            listeners: [
              {
                instance: null,
                listener: function() {
                  if (nativeEvent.defaultPrevented) {
                    if (0 !== currentEventTransitionLane) {
                      var formData = submitter ? createFormDataWithSubmitter(nativeEventTarget, submitter) : new FormData(nativeEventTarget);
                      startHostTransition(
                        maybeTargetInst,
                        {
                          pending: true,
                          data: formData,
                          method: nativeEventTarget.method,
                          action
                        },
                        null,
                        formData
                      );
                    }
                  } else
                    "function" === typeof action && (event.preventDefault(), formData = submitter ? createFormDataWithSubmitter(nativeEventTarget, submitter) : new FormData(nativeEventTarget), startHostTransition(
                      maybeTargetInst,
                      {
                        pending: true,
                        data: formData,
                        method: nativeEventTarget.method,
                        action
                      },
                      action,
                      formData
                    ));
                },
                currentTarget: nativeEventTarget
              }
            ]
          });
        }
      }
      for (i$jscomp$inline_1577 = 0; i$jscomp$inline_1577 < simpleEventPluginEvents.length; i$jscomp$inline_1577++) {
        eventName$jscomp$inline_1578 = simpleEventPluginEvents[i$jscomp$inline_1577], domEventName$jscomp$inline_1579 = eventName$jscomp$inline_1578.toLowerCase(), capitalizedEvent$jscomp$inline_1580 = eventName$jscomp$inline_1578[0].toUpperCase() + eventName$jscomp$inline_1578.slice(1);
        registerSimpleEvent(
          domEventName$jscomp$inline_1579,
          "on" + capitalizedEvent$jscomp$inline_1580
        );
      }
      var eventName$jscomp$inline_1578;
      var domEventName$jscomp$inline_1579;
      var capitalizedEvent$jscomp$inline_1580;
      var i$jscomp$inline_1577;
      registerSimpleEvent(ANIMATION_END, "onAnimationEnd");
      registerSimpleEvent(ANIMATION_ITERATION, "onAnimationIteration");
      registerSimpleEvent(ANIMATION_START, "onAnimationStart");
      registerSimpleEvent("dblclick", "onDoubleClick");
      registerSimpleEvent("focusin", "onFocus");
      registerSimpleEvent("focusout", "onBlur");
      registerSimpleEvent(TRANSITION_RUN, "onTransitionRun");
      registerSimpleEvent(TRANSITION_START, "onTransitionStart");
      registerSimpleEvent(TRANSITION_CANCEL, "onTransitionCancel");
      registerSimpleEvent(TRANSITION_END, "onTransitionEnd");
      registerDirectEvent("onMouseEnter", ["mouseout", "mouseover"]);
      registerDirectEvent("onMouseLeave", ["mouseout", "mouseover"]);
      registerDirectEvent("onPointerEnter", ["pointerout", "pointerover"]);
      registerDirectEvent("onPointerLeave", ["pointerout", "pointerover"]);
      registerTwoPhaseEvent(
        "onChange",
        "change click focusin focusout input keydown keyup selectionchange".split(" ")
      );
      registerTwoPhaseEvent(
        "onSelect",
        "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(
          " "
        )
      );
      registerTwoPhaseEvent("onBeforeInput", [
        "compositionend",
        "keypress",
        "textInput",
        "paste"
      ]);
      registerTwoPhaseEvent(
        "onCompositionEnd",
        "compositionend focusout keydown keypress keyup mousedown".split(" ")
      );
      registerTwoPhaseEvent(
        "onCompositionStart",
        "compositionstart focusout keydown keypress keyup mousedown".split(" ")
      );
      registerTwoPhaseEvent(
        "onCompositionUpdate",
        "compositionupdate focusout keydown keypress keyup mousedown".split(" ")
      );
      var mediaEventTypes = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(
        " "
      );
      var nonDelegatedEvents = new Set(
        "beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(mediaEventTypes)
      );
      function processDispatchQueue(dispatchQueue, eventSystemFlags) {
        eventSystemFlags = 0 !== (eventSystemFlags & 4);
        for (var i = 0; i < dispatchQueue.length; i++) {
          var _dispatchQueue$i = dispatchQueue[i], event = _dispatchQueue$i.event;
          _dispatchQueue$i = _dispatchQueue$i.listeners;
          a: {
            var previousInstance = void 0;
            if (eventSystemFlags)
              for (var i$jscomp$0 = _dispatchQueue$i.length - 1; 0 <= i$jscomp$0; i$jscomp$0--) {
                var _dispatchListeners$i = _dispatchQueue$i[i$jscomp$0], instance = _dispatchListeners$i.instance, currentTarget = _dispatchListeners$i.currentTarget;
                _dispatchListeners$i = _dispatchListeners$i.listener;
                if (instance !== previousInstance && event.isPropagationStopped())
                  break a;
                previousInstance = _dispatchListeners$i;
                event.currentTarget = currentTarget;
                try {
                  previousInstance(event);
                } catch (error) {
                  reportGlobalError(error);
                }
                event.currentTarget = null;
                previousInstance = instance;
              }
            else
              for (i$jscomp$0 = 0; i$jscomp$0 < _dispatchQueue$i.length; i$jscomp$0++) {
                _dispatchListeners$i = _dispatchQueue$i[i$jscomp$0];
                instance = _dispatchListeners$i.instance;
                currentTarget = _dispatchListeners$i.currentTarget;
                _dispatchListeners$i = _dispatchListeners$i.listener;
                if (instance !== previousInstance && event.isPropagationStopped())
                  break a;
                previousInstance = _dispatchListeners$i;
                event.currentTarget = currentTarget;
                try {
                  previousInstance(event);
                } catch (error) {
                  reportGlobalError(error);
                }
                event.currentTarget = null;
                previousInstance = instance;
              }
          }
        }
      }
      function listenToNonDelegatedEvent(domEventName, targetElement) {
        var JSCompiler_inline_result = targetElement[internalEventHandlersKey];
        void 0 === JSCompiler_inline_result && (JSCompiler_inline_result = targetElement[internalEventHandlersKey] = /* @__PURE__ */ new Set());
        var listenerSetKey = domEventName + "__bubble";
        JSCompiler_inline_result.has(listenerSetKey) || (addTrappedEventListener(targetElement, domEventName, 2, false), JSCompiler_inline_result.add(listenerSetKey));
      }
      function listenToNativeEvent(domEventName, isCapturePhaseListener, target) {
        var eventSystemFlags = 0;
        isCapturePhaseListener && (eventSystemFlags |= 4);
        addTrappedEventListener(
          target,
          domEventName,
          eventSystemFlags,
          isCapturePhaseListener
        );
      }
      var listeningMarker = "_reactListening" + Math.random().toString(36).slice(2);
      function listenToAllSupportedEvents(rootContainerElement) {
        if (!rootContainerElement[listeningMarker]) {
          rootContainerElement[listeningMarker] = true;
          allNativeEvents.forEach(function(domEventName) {
            "selectionchange" !== domEventName && (nonDelegatedEvents.has(domEventName) || listenToNativeEvent(domEventName, false, rootContainerElement), listenToNativeEvent(domEventName, true, rootContainerElement));
          });
          var ownerDocument = 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
          null === ownerDocument || ownerDocument[listeningMarker] || (ownerDocument[listeningMarker] = true, listenToNativeEvent("selectionchange", false, ownerDocument));
        }
      }
      function addTrappedEventListener(targetContainer, domEventName, eventSystemFlags, isCapturePhaseListener) {
        switch (getEventPriority(domEventName)) {
          case 2:
            var listenerWrapper = dispatchDiscreteEvent;
            break;
          case 8:
            listenerWrapper = dispatchContinuousEvent;
            break;
          default:
            listenerWrapper = dispatchEvent;
        }
        eventSystemFlags = listenerWrapper.bind(
          null,
          domEventName,
          eventSystemFlags,
          targetContainer
        );
        listenerWrapper = void 0;
        !passiveBrowserEventsSupported || "touchstart" !== domEventName && "touchmove" !== domEventName && "wheel" !== domEventName || (listenerWrapper = true);
        isCapturePhaseListener ? void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, {
          capture: true,
          passive: listenerWrapper
        }) : targetContainer.addEventListener(domEventName, eventSystemFlags, true) : void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, {
          passive: listenerWrapper
        }) : targetContainer.addEventListener(domEventName, eventSystemFlags, false);
      }
      function dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, targetInst$jscomp$0, targetContainer) {
        var ancestorInst = targetInst$jscomp$0;
        if (0 === (eventSystemFlags & 1) && 0 === (eventSystemFlags & 2) && null !== targetInst$jscomp$0)
          a: for (; ; ) {
            if (null === targetInst$jscomp$0) return;
            var nodeTag = targetInst$jscomp$0.tag;
            if (3 === nodeTag || 4 === nodeTag) {
              var container = targetInst$jscomp$0.stateNode.containerInfo;
              if (container === targetContainer) break;
              if (4 === nodeTag)
                for (nodeTag = targetInst$jscomp$0.return; null !== nodeTag; ) {
                  var grandTag = nodeTag.tag;
                  if ((3 === grandTag || 4 === grandTag) && nodeTag.stateNode.containerInfo === targetContainer)
                    return;
                  nodeTag = nodeTag.return;
                }
              for (; null !== container; ) {
                nodeTag = getClosestInstanceFromNode(container);
                if (null === nodeTag) return;
                grandTag = nodeTag.tag;
                if (5 === grandTag || 6 === grandTag || 26 === grandTag || 27 === grandTag) {
                  targetInst$jscomp$0 = ancestorInst = nodeTag;
                  continue a;
                }
                container = container.parentNode;
              }
            }
            targetInst$jscomp$0 = targetInst$jscomp$0.return;
          }
        batchedUpdates$1(function() {
          var targetInst = ancestorInst, nativeEventTarget = getEventTarget(nativeEvent), dispatchQueue = [];
          a: {
            var reactName = topLevelEventsToReactNames.get(domEventName);
            if (void 0 !== reactName) {
              var SyntheticEventCtor = SyntheticEvent, reactEventType = domEventName;
              switch (domEventName) {
                case "keypress":
                  if (0 === getEventCharCode(nativeEvent)) break a;
                case "keydown":
                case "keyup":
                  SyntheticEventCtor = SyntheticKeyboardEvent;
                  break;
                case "focusin":
                  reactEventType = "focus";
                  SyntheticEventCtor = SyntheticFocusEvent;
                  break;
                case "focusout":
                  reactEventType = "blur";
                  SyntheticEventCtor = SyntheticFocusEvent;
                  break;
                case "beforeblur":
                case "afterblur":
                  SyntheticEventCtor = SyntheticFocusEvent;
                  break;
                case "click":
                  if (2 === nativeEvent.button) break a;
                case "auxclick":
                case "dblclick":
                case "mousedown":
                case "mousemove":
                case "mouseup":
                case "mouseout":
                case "mouseover":
                case "contextmenu":
                  SyntheticEventCtor = SyntheticMouseEvent;
                  break;
                case "drag":
                case "dragend":
                case "dragenter":
                case "dragexit":
                case "dragleave":
                case "dragover":
                case "dragstart":
                case "drop":
                  SyntheticEventCtor = SyntheticDragEvent;
                  break;
                case "touchcancel":
                case "touchend":
                case "touchmove":
                case "touchstart":
                  SyntheticEventCtor = SyntheticTouchEvent;
                  break;
                case ANIMATION_END:
                case ANIMATION_ITERATION:
                case ANIMATION_START:
                  SyntheticEventCtor = SyntheticAnimationEvent;
                  break;
                case TRANSITION_END:
                  SyntheticEventCtor = SyntheticTransitionEvent;
                  break;
                case "scroll":
                case "scrollend":
                  SyntheticEventCtor = SyntheticUIEvent;
                  break;
                case "wheel":
                  SyntheticEventCtor = SyntheticWheelEvent;
                  break;
                case "copy":
                case "cut":
                case "paste":
                  SyntheticEventCtor = SyntheticClipboardEvent;
                  break;
                case "gotpointercapture":
                case "lostpointercapture":
                case "pointercancel":
                case "pointerdown":
                case "pointermove":
                case "pointerout":
                case "pointerover":
                case "pointerup":
                  SyntheticEventCtor = SyntheticPointerEvent;
                  break;
                case "toggle":
                case "beforetoggle":
                  SyntheticEventCtor = SyntheticToggleEvent;
              }
              var inCapturePhase = 0 !== (eventSystemFlags & 4), accumulateTargetOnly = !inCapturePhase && ("scroll" === domEventName || "scrollend" === domEventName), reactEventName = inCapturePhase ? null !== reactName ? reactName + "Capture" : null : reactName;
              inCapturePhase = [];
              for (var instance = targetInst, lastHostComponent; null !== instance; ) {
                var _instance = instance;
                lastHostComponent = _instance.stateNode;
                _instance = _instance.tag;
                5 !== _instance && 26 !== _instance && 27 !== _instance || null === lastHostComponent || null === reactEventName || (_instance = getListener(instance, reactEventName), null != _instance && inCapturePhase.push(
                  createDispatchListener(instance, _instance, lastHostComponent)
                ));
                if (accumulateTargetOnly) break;
                instance = instance.return;
              }
              0 < inCapturePhase.length && (reactName = new SyntheticEventCtor(
                reactName,
                reactEventType,
                null,
                nativeEvent,
                nativeEventTarget
              ), dispatchQueue.push({ event: reactName, listeners: inCapturePhase }));
            }
          }
          if (0 === (eventSystemFlags & 7)) {
            a: {
              reactName = "mouseover" === domEventName || "pointerover" === domEventName;
              SyntheticEventCtor = "mouseout" === domEventName || "pointerout" === domEventName;
              if (reactName && nativeEvent !== currentReplayingEvent && (reactEventType = nativeEvent.relatedTarget || nativeEvent.fromElement) && (getClosestInstanceFromNode(reactEventType) || reactEventType[internalContainerInstanceKey]))
                break a;
              if (SyntheticEventCtor || reactName) {
                reactName = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget : (reactName = nativeEventTarget.ownerDocument) ? reactName.defaultView || reactName.parentWindow : window;
                if (SyntheticEventCtor) {
                  if (reactEventType = nativeEvent.relatedTarget || nativeEvent.toElement, SyntheticEventCtor = targetInst, reactEventType = reactEventType ? getClosestInstanceFromNode(reactEventType) : null, null !== reactEventType && (accumulateTargetOnly = getNearestMountedFiber(reactEventType), inCapturePhase = reactEventType.tag, reactEventType !== accumulateTargetOnly || 5 !== inCapturePhase && 27 !== inCapturePhase && 6 !== inCapturePhase))
                    reactEventType = null;
                } else SyntheticEventCtor = null, reactEventType = targetInst;
                if (SyntheticEventCtor !== reactEventType) {
                  inCapturePhase = SyntheticMouseEvent;
                  _instance = "onMouseLeave";
                  reactEventName = "onMouseEnter";
                  instance = "mouse";
                  if ("pointerout" === domEventName || "pointerover" === domEventName)
                    inCapturePhase = SyntheticPointerEvent, _instance = "onPointerLeave", reactEventName = "onPointerEnter", instance = "pointer";
                  accumulateTargetOnly = null == SyntheticEventCtor ? reactName : getNodeFromInstance(SyntheticEventCtor);
                  lastHostComponent = null == reactEventType ? reactName : getNodeFromInstance(reactEventType);
                  reactName = new inCapturePhase(
                    _instance,
                    instance + "leave",
                    SyntheticEventCtor,
                    nativeEvent,
                    nativeEventTarget
                  );
                  reactName.target = accumulateTargetOnly;
                  reactName.relatedTarget = lastHostComponent;
                  _instance = null;
                  getClosestInstanceFromNode(nativeEventTarget) === targetInst && (inCapturePhase = new inCapturePhase(
                    reactEventName,
                    instance + "enter",
                    reactEventType,
                    nativeEvent,
                    nativeEventTarget
                  ), inCapturePhase.target = lastHostComponent, inCapturePhase.relatedTarget = accumulateTargetOnly, _instance = inCapturePhase);
                  accumulateTargetOnly = _instance;
                  if (SyntheticEventCtor && reactEventType)
                    b: {
                      inCapturePhase = getParent;
                      reactEventName = SyntheticEventCtor;
                      instance = reactEventType;
                      lastHostComponent = 0;
                      for (_instance = reactEventName; _instance; _instance = inCapturePhase(_instance))
                        lastHostComponent++;
                      _instance = 0;
                      for (var tempB = instance; tempB; tempB = inCapturePhase(tempB))
                        _instance++;
                      for (; 0 < lastHostComponent - _instance; )
                        reactEventName = inCapturePhase(reactEventName), lastHostComponent--;
                      for (; 0 < _instance - lastHostComponent; )
                        instance = inCapturePhase(instance), _instance--;
                      for (; lastHostComponent--; ) {
                        if (reactEventName === instance || null !== instance && reactEventName === instance.alternate) {
                          inCapturePhase = reactEventName;
                          break b;
                        }
                        reactEventName = inCapturePhase(reactEventName);
                        instance = inCapturePhase(instance);
                      }
                      inCapturePhase = null;
                    }
                  else inCapturePhase = null;
                  null !== SyntheticEventCtor && accumulateEnterLeaveListenersForEvent(
                    dispatchQueue,
                    reactName,
                    SyntheticEventCtor,
                    inCapturePhase,
                    false
                  );
                  null !== reactEventType && null !== accumulateTargetOnly && accumulateEnterLeaveListenersForEvent(
                    dispatchQueue,
                    accumulateTargetOnly,
                    reactEventType,
                    inCapturePhase,
                    true
                  );
                }
              }
            }
            a: {
              reactName = targetInst ? getNodeFromInstance(targetInst) : window;
              SyntheticEventCtor = reactName.nodeName && reactName.nodeName.toLowerCase();
              if ("select" === SyntheticEventCtor || "input" === SyntheticEventCtor && "file" === reactName.type)
                var getTargetInstFunc = getTargetInstForChangeEvent;
              else if (isTextInputElement(reactName))
                if (isInputEventSupported)
                  getTargetInstFunc = getTargetInstForInputOrChangeEvent;
                else {
                  getTargetInstFunc = getTargetInstForInputEventPolyfill;
                  var handleEventFunc = handleEventsForInputEventPolyfill;
                }
              else
                SyntheticEventCtor = reactName.nodeName, !SyntheticEventCtor || "input" !== SyntheticEventCtor.toLowerCase() || "checkbox" !== reactName.type && "radio" !== reactName.type ? targetInst && isCustomElement(targetInst.elementType) && (getTargetInstFunc = getTargetInstForChangeEvent) : getTargetInstFunc = getTargetInstForClickEvent;
              if (getTargetInstFunc && (getTargetInstFunc = getTargetInstFunc(domEventName, targetInst))) {
                createAndAccumulateChangeEvent(
                  dispatchQueue,
                  getTargetInstFunc,
                  nativeEvent,
                  nativeEventTarget
                );
                break a;
              }
              handleEventFunc && handleEventFunc(domEventName, reactName, targetInst);
              "focusout" === domEventName && targetInst && "number" === reactName.type && null != targetInst.memoizedProps.value && setDefaultValue(reactName, "number", reactName.value);
            }
            handleEventFunc = targetInst ? getNodeFromInstance(targetInst) : window;
            switch (domEventName) {
              case "focusin":
                if (isTextInputElement(handleEventFunc) || "true" === handleEventFunc.contentEditable)
                  activeElement = handleEventFunc, activeElementInst = targetInst, lastSelection = null;
                break;
              case "focusout":
                lastSelection = activeElementInst = activeElement = null;
                break;
              case "mousedown":
                mouseDown = true;
                break;
              case "contextmenu":
              case "mouseup":
              case "dragend":
                mouseDown = false;
                constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
                break;
              case "selectionchange":
                if (skipSelectionChangeEvent) break;
              case "keydown":
              case "keyup":
                constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
            }
            var fallbackData;
            if (canUseCompositionEvent)
              b: {
                switch (domEventName) {
                  case "compositionstart":
                    var eventType = "onCompositionStart";
                    break b;
                  case "compositionend":
                    eventType = "onCompositionEnd";
                    break b;
                  case "compositionupdate":
                    eventType = "onCompositionUpdate";
                    break b;
                }
                eventType = void 0;
              }
            else
              isComposing ? isFallbackCompositionEnd(domEventName, nativeEvent) && (eventType = "onCompositionEnd") : "keydown" === domEventName && 229 === nativeEvent.keyCode && (eventType = "onCompositionStart");
            eventType && (useFallbackCompositionData && "ko" !== nativeEvent.locale && (isComposing || "onCompositionStart" !== eventType ? "onCompositionEnd" === eventType && isComposing && (fallbackData = getData()) : (root = nativeEventTarget, startText = "value" in root ? root.value : root.textContent, isComposing = true)), handleEventFunc = accumulateTwoPhaseListeners(targetInst, eventType), 0 < handleEventFunc.length && (eventType = new SyntheticCompositionEvent(
              eventType,
              domEventName,
              null,
              nativeEvent,
              nativeEventTarget
            ), dispatchQueue.push({ event: eventType, listeners: handleEventFunc }), fallbackData ? eventType.data = fallbackData : (fallbackData = getDataFromCustomEvent(nativeEvent), null !== fallbackData && (eventType.data = fallbackData))));
            if (fallbackData = canUseTextInputEvent ? getNativeBeforeInputChars(domEventName, nativeEvent) : getFallbackBeforeInputChars(domEventName, nativeEvent))
              eventType = accumulateTwoPhaseListeners(targetInst, "onBeforeInput"), 0 < eventType.length && (handleEventFunc = new SyntheticCompositionEvent(
                "onBeforeInput",
                "beforeinput",
                null,
                nativeEvent,
                nativeEventTarget
              ), dispatchQueue.push({
                event: handleEventFunc,
                listeners: eventType
              }), handleEventFunc.data = fallbackData);
            extractEvents$1(
              dispatchQueue,
              domEventName,
              targetInst,
              nativeEvent,
              nativeEventTarget
            );
          }
          processDispatchQueue(dispatchQueue, eventSystemFlags);
        });
      }
      function createDispatchListener(instance, listener, currentTarget) {
        return {
          instance,
          listener,
          currentTarget
        };
      }
      function accumulateTwoPhaseListeners(targetFiber, reactName) {
        for (var captureName = reactName + "Capture", listeners5 = []; null !== targetFiber; ) {
          var _instance2 = targetFiber, stateNode = _instance2.stateNode;
          _instance2 = _instance2.tag;
          5 !== _instance2 && 26 !== _instance2 && 27 !== _instance2 || null === stateNode || (_instance2 = getListener(targetFiber, captureName), null != _instance2 && listeners5.unshift(
            createDispatchListener(targetFiber, _instance2, stateNode)
          ), _instance2 = getListener(targetFiber, reactName), null != _instance2 && listeners5.push(
            createDispatchListener(targetFiber, _instance2, stateNode)
          ));
          if (3 === targetFiber.tag) return listeners5;
          targetFiber = targetFiber.return;
        }
        return [];
      }
      function getParent(inst) {
        if (null === inst) return null;
        do
          inst = inst.return;
        while (inst && 5 !== inst.tag && 27 !== inst.tag);
        return inst ? inst : null;
      }
      function accumulateEnterLeaveListenersForEvent(dispatchQueue, event, target, common, inCapturePhase) {
        for (var registrationName = event._reactName, listeners5 = []; null !== target && target !== common; ) {
          var _instance3 = target, alternate = _instance3.alternate, stateNode = _instance3.stateNode;
          _instance3 = _instance3.tag;
          if (null !== alternate && alternate === common) break;
          5 !== _instance3 && 26 !== _instance3 && 27 !== _instance3 || null === stateNode || (alternate = stateNode, inCapturePhase ? (stateNode = getListener(target, registrationName), null != stateNode && listeners5.unshift(
            createDispatchListener(target, stateNode, alternate)
          )) : inCapturePhase || (stateNode = getListener(target, registrationName), null != stateNode && listeners5.push(
            createDispatchListener(target, stateNode, alternate)
          )));
          target = target.return;
        }
        0 !== listeners5.length && dispatchQueue.push({ event, listeners: listeners5 });
      }
      var NORMALIZE_NEWLINES_REGEX = /\r\n?/g;
      var NORMALIZE_NULL_AND_REPLACEMENT_REGEX = /\u0000|\uFFFD/g;
      function normalizeMarkupForTextOrAttribute(markup) {
        return ("string" === typeof markup ? markup : "" + markup).replace(NORMALIZE_NEWLINES_REGEX, "\n").replace(NORMALIZE_NULL_AND_REPLACEMENT_REGEX, "");
      }
      function checkForUnmatchedText(serverText, clientText) {
        clientText = normalizeMarkupForTextOrAttribute(clientText);
        return normalizeMarkupForTextOrAttribute(serverText) === clientText ? true : false;
      }
      function setProp(domElement, tag, key, value, props, prevValue) {
        switch (key) {
          case "children":
            "string" === typeof value ? "body" === tag || "textarea" === tag && "" === value || setTextContent(domElement, value) : ("number" === typeof value || "bigint" === typeof value) && "body" !== tag && setTextContent(domElement, "" + value);
            break;
          case "className":
            setValueForKnownAttribute(domElement, "class", value);
            break;
          case "tabIndex":
            setValueForKnownAttribute(domElement, "tabindex", value);
            break;
          case "dir":
          case "role":
          case "viewBox":
          case "width":
          case "height":
            setValueForKnownAttribute(domElement, key, value);
            break;
          case "style":
            setValueForStyles(domElement, value, prevValue);
            break;
          case "data":
            if ("object" !== tag) {
              setValueForKnownAttribute(domElement, "data", value);
              break;
            }
          case "src":
          case "href":
            if ("" === value && ("a" !== tag || "href" !== key)) {
              domElement.removeAttribute(key);
              break;
            }
            if (null == value || "function" === typeof value || "symbol" === typeof value || "boolean" === typeof value) {
              domElement.removeAttribute(key);
              break;
            }
            value = sanitizeURL("" + value);
            domElement.setAttribute(key, value);
            break;
          case "action":
          case "formAction":
            if ("function" === typeof value) {
              domElement.setAttribute(
                key,
                "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')"
              );
              break;
            } else
              "function" === typeof prevValue && ("formAction" === key ? ("input" !== tag && setProp(domElement, tag, "name", props.name, props, null), setProp(
                domElement,
                tag,
                "formEncType",
                props.formEncType,
                props,
                null
              ), setProp(
                domElement,
                tag,
                "formMethod",
                props.formMethod,
                props,
                null
              ), setProp(
                domElement,
                tag,
                "formTarget",
                props.formTarget,
                props,
                null
              )) : (setProp(domElement, tag, "encType", props.encType, props, null), setProp(domElement, tag, "method", props.method, props, null), setProp(domElement, tag, "target", props.target, props, null)));
            if (null == value || "symbol" === typeof value || "boolean" === typeof value) {
              domElement.removeAttribute(key);
              break;
            }
            value = sanitizeURL("" + value);
            domElement.setAttribute(key, value);
            break;
          case "onClick":
            null != value && (domElement.onclick = noop$1);
            break;
          case "onScroll":
            null != value && listenToNonDelegatedEvent("scroll", domElement);
            break;
          case "onScrollEnd":
            null != value && listenToNonDelegatedEvent("scrollend", domElement);
            break;
          case "dangerouslySetInnerHTML":
            if (null != value) {
              if ("object" !== typeof value || !("__html" in value))
                throw Error(formatProdErrorMessage(61));
              key = value.__html;
              if (null != key) {
                if (null != props.children) throw Error(formatProdErrorMessage(60));
                domElement.innerHTML = key;
              }
            }
            break;
          case "multiple":
            domElement.multiple = value && "function" !== typeof value && "symbol" !== typeof value;
            break;
          case "muted":
            domElement.muted = value && "function" !== typeof value && "symbol" !== typeof value;
            break;
          case "suppressContentEditableWarning":
          case "suppressHydrationWarning":
          case "defaultValue":
          case "defaultChecked":
          case "innerHTML":
          case "ref":
            break;
          case "autoFocus":
            break;
          case "xlinkHref":
            if (null == value || "function" === typeof value || "boolean" === typeof value || "symbol" === typeof value) {
              domElement.removeAttribute("xlink:href");
              break;
            }
            key = sanitizeURL("" + value);
            domElement.setAttributeNS(
              "http://www.w3.org/1999/xlink",
              "xlink:href",
              key
            );
            break;
          case "contentEditable":
          case "spellCheck":
          case "draggable":
          case "value":
          case "autoReverse":
          case "externalResourcesRequired":
          case "focusable":
          case "preserveAlpha":
            null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, "" + value) : domElement.removeAttribute(key);
            break;
          case "inert":
          case "allowFullScreen":
          case "async":
          case "autoPlay":
          case "controls":
          case "default":
          case "defer":
          case "disabled":
          case "disablePictureInPicture":
          case "disableRemotePlayback":
          case "formNoValidate":
          case "hidden":
          case "loop":
          case "noModule":
          case "noValidate":
          case "open":
          case "playsInline":
          case "readOnly":
          case "required":
          case "reversed":
          case "scoped":
          case "seamless":
          case "itemScope":
            value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, "") : domElement.removeAttribute(key);
            break;
          case "capture":
          case "download":
            true === value ? domElement.setAttribute(key, "") : false !== value && null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
            break;
          case "cols":
          case "rows":
          case "size":
          case "span":
            null != value && "function" !== typeof value && "symbol" !== typeof value && !isNaN(value) && 1 <= value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
            break;
          case "rowSpan":
          case "start":
            null == value || "function" === typeof value || "symbol" === typeof value || isNaN(value) ? domElement.removeAttribute(key) : domElement.setAttribute(key, value);
            break;
          case "popover":
            listenToNonDelegatedEvent("beforetoggle", domElement);
            listenToNonDelegatedEvent("toggle", domElement);
            setValueForAttribute(domElement, "popover", value);
            break;
          case "xlinkActuate":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/1999/xlink",
              "xlink:actuate",
              value
            );
            break;
          case "xlinkArcrole":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/1999/xlink",
              "xlink:arcrole",
              value
            );
            break;
          case "xlinkRole":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/1999/xlink",
              "xlink:role",
              value
            );
            break;
          case "xlinkShow":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/1999/xlink",
              "xlink:show",
              value
            );
            break;
          case "xlinkTitle":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/1999/xlink",
              "xlink:title",
              value
            );
            break;
          case "xlinkType":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/1999/xlink",
              "xlink:type",
              value
            );
            break;
          case "xmlBase":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/XML/1998/namespace",
              "xml:base",
              value
            );
            break;
          case "xmlLang":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/XML/1998/namespace",
              "xml:lang",
              value
            );
            break;
          case "xmlSpace":
            setValueForNamespacedAttribute(
              domElement,
              "http://www.w3.org/XML/1998/namespace",
              "xml:space",
              value
            );
            break;
          case "is":
            setValueForAttribute(domElement, "is", value);
            break;
          case "innerText":
          case "textContent":
            break;
          default:
            if (!(2 < key.length) || "o" !== key[0] && "O" !== key[0] || "n" !== key[1] && "N" !== key[1])
              key = aliases.get(key) || key, setValueForAttribute(domElement, key, value);
        }
      }
      function setPropOnCustomElement(domElement, tag, key, value, props, prevValue) {
        switch (key) {
          case "style":
            setValueForStyles(domElement, value, prevValue);
            break;
          case "dangerouslySetInnerHTML":
            if (null != value) {
              if ("object" !== typeof value || !("__html" in value))
                throw Error(formatProdErrorMessage(61));
              key = value.__html;
              if (null != key) {
                if (null != props.children) throw Error(formatProdErrorMessage(60));
                domElement.innerHTML = key;
              }
            }
            break;
          case "children":
            "string" === typeof value ? setTextContent(domElement, value) : ("number" === typeof value || "bigint" === typeof value) && setTextContent(domElement, "" + value);
            break;
          case "onScroll":
            null != value && listenToNonDelegatedEvent("scroll", domElement);
            break;
          case "onScrollEnd":
            null != value && listenToNonDelegatedEvent("scrollend", domElement);
            break;
          case "onClick":
            null != value && (domElement.onclick = noop$1);
            break;
          case "suppressContentEditableWarning":
          case "suppressHydrationWarning":
          case "innerHTML":
          case "ref":
            break;
          case "innerText":
          case "textContent":
            break;
          default:
            if (!registrationNameDependencies.hasOwnProperty(key))
              a: {
                if ("o" === key[0] && "n" === key[1] && (props = key.endsWith("Capture"), tag = key.slice(2, props ? key.length - 7 : void 0), prevValue = domElement[internalPropsKey] || null, prevValue = null != prevValue ? prevValue[key] : null, "function" === typeof prevValue && domElement.removeEventListener(tag, prevValue, props), "function" === typeof value)) {
                  "function" !== typeof prevValue && null !== prevValue && (key in domElement ? domElement[key] = null : domElement.hasAttribute(key) && domElement.removeAttribute(key));
                  domElement.addEventListener(tag, value, props);
                  break a;
                }
                key in domElement ? domElement[key] = value : true === value ? domElement.setAttribute(key, "") : setValueForAttribute(domElement, key, value);
              }
        }
      }
      function setInitialProperties(domElement, tag, props) {
        switch (tag) {
          case "div":
          case "span":
          case "svg":
          case "path":
          case "a":
          case "g":
          case "p":
          case "li":
            break;
          case "img":
            listenToNonDelegatedEvent("error", domElement);
            listenToNonDelegatedEvent("load", domElement);
            var hasSrc = false, hasSrcSet = false, propKey;
            for (propKey in props)
              if (props.hasOwnProperty(propKey)) {
                var propValue = props[propKey];
                if (null != propValue)
                  switch (propKey) {
                    case "src":
                      hasSrc = true;
                      break;
                    case "srcSet":
                      hasSrcSet = true;
                      break;
                    case "children":
                    case "dangerouslySetInnerHTML":
                      throw Error(formatProdErrorMessage(137, tag));
                    default:
                      setProp(domElement, tag, propKey, propValue, props, null);
                  }
              }
            hasSrcSet && setProp(domElement, tag, "srcSet", props.srcSet, props, null);
            hasSrc && setProp(domElement, tag, "src", props.src, props, null);
            return;
          case "input":
            listenToNonDelegatedEvent("invalid", domElement);
            var defaultValue = propKey = propValue = hasSrcSet = null, checked = null, defaultChecked = null;
            for (hasSrc in props)
              if (props.hasOwnProperty(hasSrc)) {
                var propValue$184 = props[hasSrc];
                if (null != propValue$184)
                  switch (hasSrc) {
                    case "name":
                      hasSrcSet = propValue$184;
                      break;
                    case "type":
                      propValue = propValue$184;
                      break;
                    case "checked":
                      checked = propValue$184;
                      break;
                    case "defaultChecked":
                      defaultChecked = propValue$184;
                      break;
                    case "value":
                      propKey = propValue$184;
                      break;
                    case "defaultValue":
                      defaultValue = propValue$184;
                      break;
                    case "children":
                    case "dangerouslySetInnerHTML":
                      if (null != propValue$184)
                        throw Error(formatProdErrorMessage(137, tag));
                      break;
                    default:
                      setProp(domElement, tag, hasSrc, propValue$184, props, null);
                  }
              }
            initInput(
              domElement,
              propKey,
              defaultValue,
              checked,
              defaultChecked,
              propValue,
              hasSrcSet,
              false
            );
            return;
          case "select":
            listenToNonDelegatedEvent("invalid", domElement);
            hasSrc = propValue = propKey = null;
            for (hasSrcSet in props)
              if (props.hasOwnProperty(hasSrcSet) && (defaultValue = props[hasSrcSet], null != defaultValue))
                switch (hasSrcSet) {
                  case "value":
                    propKey = defaultValue;
                    break;
                  case "defaultValue":
                    propValue = defaultValue;
                    break;
                  case "multiple":
                    hasSrc = defaultValue;
                  default:
                    setProp(domElement, tag, hasSrcSet, defaultValue, props, null);
                }
            tag = propKey;
            props = propValue;
            domElement.multiple = !!hasSrc;
            null != tag ? updateOptions(domElement, !!hasSrc, tag, false) : null != props && updateOptions(domElement, !!hasSrc, props, true);
            return;
          case "textarea":
            listenToNonDelegatedEvent("invalid", domElement);
            propKey = hasSrcSet = hasSrc = null;
            for (propValue in props)
              if (props.hasOwnProperty(propValue) && (defaultValue = props[propValue], null != defaultValue))
                switch (propValue) {
                  case "value":
                    hasSrc = defaultValue;
                    break;
                  case "defaultValue":
                    hasSrcSet = defaultValue;
                    break;
                  case "children":
                    propKey = defaultValue;
                    break;
                  case "dangerouslySetInnerHTML":
                    if (null != defaultValue) throw Error(formatProdErrorMessage(91));
                    break;
                  default:
                    setProp(domElement, tag, propValue, defaultValue, props, null);
                }
            initTextarea(domElement, hasSrc, hasSrcSet, propKey);
            return;
          case "option":
            for (checked in props)
              if (props.hasOwnProperty(checked) && (hasSrc = props[checked], null != hasSrc))
                switch (checked) {
                  case "selected":
                    domElement.selected = hasSrc && "function" !== typeof hasSrc && "symbol" !== typeof hasSrc;
                    break;
                  default:
                    setProp(domElement, tag, checked, hasSrc, props, null);
                }
            return;
          case "dialog":
            listenToNonDelegatedEvent("beforetoggle", domElement);
            listenToNonDelegatedEvent("toggle", domElement);
            listenToNonDelegatedEvent("cancel", domElement);
            listenToNonDelegatedEvent("close", domElement);
            break;
          case "iframe":
          case "object":
            listenToNonDelegatedEvent("load", domElement);
            break;
          case "video":
          case "audio":
            for (hasSrc = 0; hasSrc < mediaEventTypes.length; hasSrc++)
              listenToNonDelegatedEvent(mediaEventTypes[hasSrc], domElement);
            break;
          case "image":
            listenToNonDelegatedEvent("error", domElement);
            listenToNonDelegatedEvent("load", domElement);
            break;
          case "details":
            listenToNonDelegatedEvent("toggle", domElement);
            break;
          case "embed":
          case "source":
          case "link":
            listenToNonDelegatedEvent("error", domElement), listenToNonDelegatedEvent("load", domElement);
          case "area":
          case "base":
          case "br":
          case "col":
          case "hr":
          case "keygen":
          case "meta":
          case "param":
          case "track":
          case "wbr":
          case "menuitem":
            for (defaultChecked in props)
              if (props.hasOwnProperty(defaultChecked) && (hasSrc = props[defaultChecked], null != hasSrc))
                switch (defaultChecked) {
                  case "children":
                  case "dangerouslySetInnerHTML":
                    throw Error(formatProdErrorMessage(137, tag));
                  default:
                    setProp(domElement, tag, defaultChecked, hasSrc, props, null);
                }
            return;
          default:
            if (isCustomElement(tag)) {
              for (propValue$184 in props)
                props.hasOwnProperty(propValue$184) && (hasSrc = props[propValue$184], void 0 !== hasSrc && setPropOnCustomElement(
                  domElement,
                  tag,
                  propValue$184,
                  hasSrc,
                  props,
                  void 0
                ));
              return;
            }
        }
        for (defaultValue in props)
          props.hasOwnProperty(defaultValue) && (hasSrc = props[defaultValue], null != hasSrc && setProp(domElement, tag, defaultValue, hasSrc, props, null));
      }
      function updateProperties(domElement, tag, lastProps, nextProps) {
        switch (tag) {
          case "div":
          case "span":
          case "svg":
          case "path":
          case "a":
          case "g":
          case "p":
          case "li":
            break;
          case "input":
            var name = null, type = null, value = null, defaultValue = null, lastDefaultValue = null, checked = null, defaultChecked = null;
            for (propKey in lastProps) {
              var lastProp = lastProps[propKey];
              if (lastProps.hasOwnProperty(propKey) && null != lastProp)
                switch (propKey) {
                  case "checked":
                    break;
                  case "value":
                    break;
                  case "defaultValue":
                    lastDefaultValue = lastProp;
                  default:
                    nextProps.hasOwnProperty(propKey) || setProp(domElement, tag, propKey, null, nextProps, lastProp);
                }
            }
            for (var propKey$201 in nextProps) {
              var propKey = nextProps[propKey$201];
              lastProp = lastProps[propKey$201];
              if (nextProps.hasOwnProperty(propKey$201) && (null != propKey || null != lastProp))
                switch (propKey$201) {
                  case "type":
                    type = propKey;
                    break;
                  case "name":
                    name = propKey;
                    break;
                  case "checked":
                    checked = propKey;
                    break;
                  case "defaultChecked":
                    defaultChecked = propKey;
                    break;
                  case "value":
                    value = propKey;
                    break;
                  case "defaultValue":
                    defaultValue = propKey;
                    break;
                  case "children":
                  case "dangerouslySetInnerHTML":
                    if (null != propKey)
                      throw Error(formatProdErrorMessage(137, tag));
                    break;
                  default:
                    propKey !== lastProp && setProp(
                      domElement,
                      tag,
                      propKey$201,
                      propKey,
                      nextProps,
                      lastProp
                    );
                }
            }
            updateInput(
              domElement,
              value,
              defaultValue,
              lastDefaultValue,
              checked,
              defaultChecked,
              type,
              name
            );
            return;
          case "select":
            propKey = value = defaultValue = propKey$201 = null;
            for (type in lastProps)
              if (lastDefaultValue = lastProps[type], lastProps.hasOwnProperty(type) && null != lastDefaultValue)
                switch (type) {
                  case "value":
                    break;
                  case "multiple":
                    propKey = lastDefaultValue;
                  default:
                    nextProps.hasOwnProperty(type) || setProp(
                      domElement,
                      tag,
                      type,
                      null,
                      nextProps,
                      lastDefaultValue
                    );
                }
            for (name in nextProps)
              if (type = nextProps[name], lastDefaultValue = lastProps[name], nextProps.hasOwnProperty(name) && (null != type || null != lastDefaultValue))
                switch (name) {
                  case "value":
                    propKey$201 = type;
                    break;
                  case "defaultValue":
                    defaultValue = type;
                    break;
                  case "multiple":
                    value = type;
                  default:
                    type !== lastDefaultValue && setProp(
                      domElement,
                      tag,
                      name,
                      type,
                      nextProps,
                      lastDefaultValue
                    );
                }
            tag = defaultValue;
            lastProps = value;
            nextProps = propKey;
            null != propKey$201 ? updateOptions(domElement, !!lastProps, propKey$201, false) : !!nextProps !== !!lastProps && (null != tag ? updateOptions(domElement, !!lastProps, tag, true) : updateOptions(domElement, !!lastProps, lastProps ? [] : "", false));
            return;
          case "textarea":
            propKey = propKey$201 = null;
            for (defaultValue in lastProps)
              if (name = lastProps[defaultValue], lastProps.hasOwnProperty(defaultValue) && null != name && !nextProps.hasOwnProperty(defaultValue))
                switch (defaultValue) {
                  case "value":
                    break;
                  case "children":
                    break;
                  default:
                    setProp(domElement, tag, defaultValue, null, nextProps, name);
                }
            for (value in nextProps)
              if (name = nextProps[value], type = lastProps[value], nextProps.hasOwnProperty(value) && (null != name || null != type))
                switch (value) {
                  case "value":
                    propKey$201 = name;
                    break;
                  case "defaultValue":
                    propKey = name;
                    break;
                  case "children":
                    break;
                  case "dangerouslySetInnerHTML":
                    if (null != name) throw Error(formatProdErrorMessage(91));
                    break;
                  default:
                    name !== type && setProp(domElement, tag, value, name, nextProps, type);
                }
            updateTextarea(domElement, propKey$201, propKey);
            return;
          case "option":
            for (var propKey$217 in lastProps)
              if (propKey$201 = lastProps[propKey$217], lastProps.hasOwnProperty(propKey$217) && null != propKey$201 && !nextProps.hasOwnProperty(propKey$217))
                switch (propKey$217) {
                  case "selected":
                    domElement.selected = false;
                    break;
                  default:
                    setProp(
                      domElement,
                      tag,
                      propKey$217,
                      null,
                      nextProps,
                      propKey$201
                    );
                }
            for (lastDefaultValue in nextProps)
              if (propKey$201 = nextProps[lastDefaultValue], propKey = lastProps[lastDefaultValue], nextProps.hasOwnProperty(lastDefaultValue) && propKey$201 !== propKey && (null != propKey$201 || null != propKey))
                switch (lastDefaultValue) {
                  case "selected":
                    domElement.selected = propKey$201 && "function" !== typeof propKey$201 && "symbol" !== typeof propKey$201;
                    break;
                  default:
                    setProp(
                      domElement,
                      tag,
                      lastDefaultValue,
                      propKey$201,
                      nextProps,
                      propKey
                    );
                }
            return;
          case "img":
          case "link":
          case "area":
          case "base":
          case "br":
          case "col":
          case "embed":
          case "hr":
          case "keygen":
          case "meta":
          case "param":
          case "source":
          case "track":
          case "wbr":
          case "menuitem":
            for (var propKey$222 in lastProps)
              propKey$201 = lastProps[propKey$222], lastProps.hasOwnProperty(propKey$222) && null != propKey$201 && !nextProps.hasOwnProperty(propKey$222) && setProp(domElement, tag, propKey$222, null, nextProps, propKey$201);
            for (checked in nextProps)
              if (propKey$201 = nextProps[checked], propKey = lastProps[checked], nextProps.hasOwnProperty(checked) && propKey$201 !== propKey && (null != propKey$201 || null != propKey))
                switch (checked) {
                  case "children":
                  case "dangerouslySetInnerHTML":
                    if (null != propKey$201)
                      throw Error(formatProdErrorMessage(137, tag));
                    break;
                  default:
                    setProp(
                      domElement,
                      tag,
                      checked,
                      propKey$201,
                      nextProps,
                      propKey
                    );
                }
            return;
          default:
            if (isCustomElement(tag)) {
              for (var propKey$227 in lastProps)
                propKey$201 = lastProps[propKey$227], lastProps.hasOwnProperty(propKey$227) && void 0 !== propKey$201 && !nextProps.hasOwnProperty(propKey$227) && setPropOnCustomElement(
                  domElement,
                  tag,
                  propKey$227,
                  void 0,
                  nextProps,
                  propKey$201
                );
              for (defaultChecked in nextProps)
                propKey$201 = nextProps[defaultChecked], propKey = lastProps[defaultChecked], !nextProps.hasOwnProperty(defaultChecked) || propKey$201 === propKey || void 0 === propKey$201 && void 0 === propKey || setPropOnCustomElement(
                  domElement,
                  tag,
                  defaultChecked,
                  propKey$201,
                  nextProps,
                  propKey
                );
              return;
            }
        }
        for (var propKey$232 in lastProps)
          propKey$201 = lastProps[propKey$232], lastProps.hasOwnProperty(propKey$232) && null != propKey$201 && !nextProps.hasOwnProperty(propKey$232) && setProp(domElement, tag, propKey$232, null, nextProps, propKey$201);
        for (lastProp in nextProps)
          propKey$201 = nextProps[lastProp], propKey = lastProps[lastProp], !nextProps.hasOwnProperty(lastProp) || propKey$201 === propKey || null == propKey$201 && null == propKey || setProp(domElement, tag, lastProp, propKey$201, nextProps, propKey);
      }
      function isLikelyStaticResource(initiatorType) {
        switch (initiatorType) {
          case "css":
          case "script":
          case "font":
          case "img":
          case "image":
          case "input":
          case "link":
            return true;
          default:
            return false;
        }
      }
      function estimateBandwidth() {
        if ("function" === typeof performance.getEntriesByType) {
          for (var count = 0, bits = 0, resourceEntries = performance.getEntriesByType("resource"), i = 0; i < resourceEntries.length; i++) {
            var entry = resourceEntries[i], transferSize = entry.transferSize, initiatorType = entry.initiatorType, duration = entry.duration;
            if (transferSize && duration && isLikelyStaticResource(initiatorType)) {
              initiatorType = 0;
              duration = entry.responseEnd;
              for (i += 1; i < resourceEntries.length; i++) {
                var overlapEntry = resourceEntries[i], overlapStartTime = overlapEntry.startTime;
                if (overlapStartTime > duration) break;
                var overlapTransferSize = overlapEntry.transferSize, overlapInitiatorType = overlapEntry.initiatorType;
                overlapTransferSize && isLikelyStaticResource(overlapInitiatorType) && (overlapEntry = overlapEntry.responseEnd, initiatorType += overlapTransferSize * (overlapEntry < duration ? 1 : (duration - overlapStartTime) / (overlapEntry - overlapStartTime)));
              }
              --i;
              bits += 8 * (transferSize + initiatorType) / (entry.duration / 1e3);
              count++;
              if (10 < count) break;
            }
          }
          if (0 < count) return bits / count / 1e6;
        }
        return navigator.connection && (count = navigator.connection.downlink, "number" === typeof count) ? count : 5;
      }
      var eventsEnabled = null;
      var selectionInformation = null;
      function getOwnerDocumentFromRootContainer(rootContainerElement) {
        return 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
      }
      function getOwnHostContext(namespaceURI) {
        switch (namespaceURI) {
          case "http://www.w3.org/2000/svg":
            return 1;
          case "http://www.w3.org/1998/Math/MathML":
            return 2;
          default:
            return 0;
        }
      }
      function getChildHostContextProd(parentNamespace, type) {
        if (0 === parentNamespace)
          switch (type) {
            case "svg":
              return 1;
            case "math":
              return 2;
            default:
              return 0;
          }
        return 1 === parentNamespace && "foreignObject" === type ? 0 : parentNamespace;
      }
      function shouldSetTextContent(type, props) {
        return "textarea" === type || "noscript" === type || "string" === typeof props.children || "number" === typeof props.children || "bigint" === typeof props.children || "object" === typeof props.dangerouslySetInnerHTML && null !== props.dangerouslySetInnerHTML && null != props.dangerouslySetInnerHTML.__html;
      }
      var currentPopstateTransitionEvent = null;
      function shouldAttemptEagerTransition() {
        var event = window.event;
        if (event && "popstate" === event.type) {
          if (event === currentPopstateTransitionEvent) return false;
          currentPopstateTransitionEvent = event;
          return true;
        }
        currentPopstateTransitionEvent = null;
        return false;
      }
      var scheduleTimeout = "function" === typeof setTimeout ? setTimeout : void 0;
      var cancelTimeout = "function" === typeof clearTimeout ? clearTimeout : void 0;
      var localPromise = "function" === typeof Promise ? Promise : void 0;
      var scheduleMicrotask = "function" === typeof queueMicrotask ? queueMicrotask : "undefined" !== typeof localPromise ? function(callback) {
        return localPromise.resolve(null).then(callback).catch(handleErrorInNextTick);
      } : scheduleTimeout;
      function handleErrorInNextTick(error) {
        setTimeout(function() {
          throw error;
        });
      }
      function isSingletonScope(type) {
        return "head" === type;
      }
      function clearHydrationBoundary(parentInstance, hydrationInstance) {
        var node = hydrationInstance, depth = 0;
        do {
          var nextNode = node.nextSibling;
          parentInstance.removeChild(node);
          if (nextNode && 8 === nextNode.nodeType)
            if (node = nextNode.data, "/$" === node || "/&" === node) {
              if (0 === depth) {
                parentInstance.removeChild(nextNode);
                retryIfBlockedOn(hydrationInstance);
                return;
              }
              depth--;
            } else if ("$" === node || "$?" === node || "$~" === node || "$!" === node || "&" === node)
              depth++;
            else if ("html" === node)
              releaseSingletonInstance(parentInstance.ownerDocument.documentElement);
            else if ("head" === node) {
              node = parentInstance.ownerDocument.head;
              releaseSingletonInstance(node);
              for (var node$jscomp$0 = node.firstChild; node$jscomp$0; ) {
                var nextNode$jscomp$0 = node$jscomp$0.nextSibling, nodeName = node$jscomp$0.nodeName;
                node$jscomp$0[internalHoistableMarker] || "SCRIPT" === nodeName || "STYLE" === nodeName || "LINK" === nodeName && "stylesheet" === node$jscomp$0.rel.toLowerCase() || node.removeChild(node$jscomp$0);
                node$jscomp$0 = nextNode$jscomp$0;
              }
            } else
              "body" === node && releaseSingletonInstance(parentInstance.ownerDocument.body);
          node = nextNode;
        } while (node);
        retryIfBlockedOn(hydrationInstance);
      }
      function hideOrUnhideDehydratedBoundary(suspenseInstance, isHidden) {
        var node = suspenseInstance;
        suspenseInstance = 0;
        do {
          var nextNode = node.nextSibling;
          1 === node.nodeType ? isHidden ? (node._stashedDisplay = node.style.display, node.style.display = "none") : (node.style.display = node._stashedDisplay || "", "" === node.getAttribute("style") && node.removeAttribute("style")) : 3 === node.nodeType && (isHidden ? (node._stashedText = node.nodeValue, node.nodeValue = "") : node.nodeValue = node._stashedText || "");
          if (nextNode && 8 === nextNode.nodeType)
            if (node = nextNode.data, "/$" === node)
              if (0 === suspenseInstance) break;
              else suspenseInstance--;
            else
              "$" !== node && "$?" !== node && "$~" !== node && "$!" !== node || suspenseInstance++;
          node = nextNode;
        } while (node);
      }
      function clearContainerSparingly(container) {
        var nextNode = container.firstChild;
        nextNode && 10 === nextNode.nodeType && (nextNode = nextNode.nextSibling);
        for (; nextNode; ) {
          var node = nextNode;
          nextNode = nextNode.nextSibling;
          switch (node.nodeName) {
            case "HTML":
            case "HEAD":
            case "BODY":
              clearContainerSparingly(node);
              detachDeletedInstance(node);
              continue;
            case "SCRIPT":
            case "STYLE":
              continue;
            case "LINK":
              if ("stylesheet" === node.rel.toLowerCase()) continue;
          }
          container.removeChild(node);
        }
      }
      function canHydrateInstance(instance, type, props, inRootOrSingleton) {
        for (; 1 === instance.nodeType; ) {
          var anyProps = props;
          if (instance.nodeName.toLowerCase() !== type.toLowerCase()) {
            if (!inRootOrSingleton && ("INPUT" !== instance.nodeName || "hidden" !== instance.type))
              break;
          } else if (!inRootOrSingleton)
            if ("input" === type && "hidden" === instance.type) {
              var name = null == anyProps.name ? null : "" + anyProps.name;
              if ("hidden" === anyProps.type && instance.getAttribute("name") === name)
                return instance;
            } else return instance;
          else if (!instance[internalHoistableMarker])
            switch (type) {
              case "meta":
                if (!instance.hasAttribute("itemprop")) break;
                return instance;
              case "link":
                name = instance.getAttribute("rel");
                if ("stylesheet" === name && instance.hasAttribute("data-precedence"))
                  break;
                else if (name !== anyProps.rel || instance.getAttribute("href") !== (null == anyProps.href || "" === anyProps.href ? null : anyProps.href) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin) || instance.getAttribute("title") !== (null == anyProps.title ? null : anyProps.title))
                  break;
                return instance;
              case "style":
                if (instance.hasAttribute("data-precedence")) break;
                return instance;
              case "script":
                name = instance.getAttribute("src");
                if ((name !== (null == anyProps.src ? null : anyProps.src) || instance.getAttribute("type") !== (null == anyProps.type ? null : anyProps.type) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin)) && name && instance.hasAttribute("async") && !instance.hasAttribute("itemprop"))
                  break;
                return instance;
              default:
                return instance;
            }
          instance = getNextHydratable(instance.nextSibling);
          if (null === instance) break;
        }
        return null;
      }
      function canHydrateTextInstance(instance, text, inRootOrSingleton) {
        if ("" === text) return null;
        for (; 3 !== instance.nodeType; ) {
          if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton)
            return null;
          instance = getNextHydratable(instance.nextSibling);
          if (null === instance) return null;
        }
        return instance;
      }
      function canHydrateHydrationBoundary(instance, inRootOrSingleton) {
        for (; 8 !== instance.nodeType; ) {
          if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton)
            return null;
          instance = getNextHydratable(instance.nextSibling);
          if (null === instance) return null;
        }
        return instance;
      }
      function isSuspenseInstancePending(instance) {
        return "$?" === instance.data || "$~" === instance.data;
      }
      function isSuspenseInstanceFallback(instance) {
        return "$!" === instance.data || "$?" === instance.data && "loading" !== instance.ownerDocument.readyState;
      }
      function registerSuspenseInstanceRetry(instance, callback) {
        var ownerDocument = instance.ownerDocument;
        if ("$~" === instance.data) instance._reactRetry = callback;
        else if ("$?" !== instance.data || "loading" !== ownerDocument.readyState)
          callback();
        else {
          var listener = function() {
            callback();
            ownerDocument.removeEventListener("DOMContentLoaded", listener);
          };
          ownerDocument.addEventListener("DOMContentLoaded", listener);
          instance._reactRetry = listener;
        }
      }
      function getNextHydratable(node) {
        for (; null != node; node = node.nextSibling) {
          var nodeType = node.nodeType;
          if (1 === nodeType || 3 === nodeType) break;
          if (8 === nodeType) {
            nodeType = node.data;
            if ("$" === nodeType || "$!" === nodeType || "$?" === nodeType || "$~" === nodeType || "&" === nodeType || "F!" === nodeType || "F" === nodeType)
              break;
            if ("/$" === nodeType || "/&" === nodeType) return null;
          }
        }
        return node;
      }
      var previousHydratableOnEnteringScopedSingleton = null;
      function getNextHydratableInstanceAfterHydrationBoundary(hydrationInstance) {
        hydrationInstance = hydrationInstance.nextSibling;
        for (var depth = 0; hydrationInstance; ) {
          if (8 === hydrationInstance.nodeType) {
            var data = hydrationInstance.data;
            if ("/$" === data || "/&" === data) {
              if (0 === depth)
                return getNextHydratable(hydrationInstance.nextSibling);
              depth--;
            } else
              "$" !== data && "$!" !== data && "$?" !== data && "$~" !== data && "&" !== data || depth++;
          }
          hydrationInstance = hydrationInstance.nextSibling;
        }
        return null;
      }
      function getParentHydrationBoundary(targetInstance) {
        targetInstance = targetInstance.previousSibling;
        for (var depth = 0; targetInstance; ) {
          if (8 === targetInstance.nodeType) {
            var data = targetInstance.data;
            if ("$" === data || "$!" === data || "$?" === data || "$~" === data || "&" === data) {
              if (0 === depth) return targetInstance;
              depth--;
            } else "/$" !== data && "/&" !== data || depth++;
          }
          targetInstance = targetInstance.previousSibling;
        }
        return null;
      }
      function resolveSingletonInstance(type, props, rootContainerInstance) {
        props = getOwnerDocumentFromRootContainer(rootContainerInstance);
        switch (type) {
          case "html":
            type = props.documentElement;
            if (!type) throw Error(formatProdErrorMessage(452));
            return type;
          case "head":
            type = props.head;
            if (!type) throw Error(formatProdErrorMessage(453));
            return type;
          case "body":
            type = props.body;
            if (!type) throw Error(formatProdErrorMessage(454));
            return type;
          default:
            throw Error(formatProdErrorMessage(451));
        }
      }
      function releaseSingletonInstance(instance) {
        for (var attributes = instance.attributes; attributes.length; )
          instance.removeAttributeNode(attributes[0]);
        detachDeletedInstance(instance);
      }
      var preloadPropsMap = /* @__PURE__ */ new Map();
      var preconnectsSet = /* @__PURE__ */ new Set();
      function getHoistableRoot(container) {
        return "function" === typeof container.getRootNode ? container.getRootNode() : 9 === container.nodeType ? container : container.ownerDocument;
      }
      var previousDispatcher = ReactDOMSharedInternals.d;
      ReactDOMSharedInternals.d = {
        f: flushSyncWork,
        r: requestFormReset,
        D: prefetchDNS,
        C: preconnect,
        L: preload,
        m: preloadModule,
        X: preinitScript,
        S: preinitStyle,
        M: preinitModuleScript
      };
      function flushSyncWork() {
        var previousWasRendering = previousDispatcher.f(), wasRendering = flushSyncWork$1();
        return previousWasRendering || wasRendering;
      }
      function requestFormReset(form) {
        var formInst = getInstanceFromNode(form);
        null !== formInst && 5 === formInst.tag && "form" === formInst.type ? requestFormReset$1(formInst) : previousDispatcher.r(form);
      }
      var globalDocument = "undefined" === typeof document ? null : document;
      function preconnectAs(rel, href, crossOrigin) {
        var ownerDocument = globalDocument;
        if (ownerDocument && "string" === typeof href && href) {
          var limitedEscapedHref = escapeSelectorAttributeValueInsideDoubleQuotes(href);
          limitedEscapedHref = 'link[rel="' + rel + '"][href="' + limitedEscapedHref + '"]';
          "string" === typeof crossOrigin && (limitedEscapedHref += '[crossorigin="' + crossOrigin + '"]');
          preconnectsSet.has(limitedEscapedHref) || (preconnectsSet.add(limitedEscapedHref), rel = { rel, crossOrigin, href }, null === ownerDocument.querySelector(limitedEscapedHref) && (href = ownerDocument.createElement("link"), setInitialProperties(href, "link", rel), markNodeAsHoistable(href), ownerDocument.head.appendChild(href)));
        }
      }
      function prefetchDNS(href) {
        previousDispatcher.D(href);
        preconnectAs("dns-prefetch", href, null);
      }
      function preconnect(href, crossOrigin) {
        previousDispatcher.C(href, crossOrigin);
        preconnectAs("preconnect", href, crossOrigin);
      }
      function preload(href, as, options2) {
        previousDispatcher.L(href, as, options2);
        var ownerDocument = globalDocument;
        if (ownerDocument && href && as) {
          var preloadSelector = 'link[rel="preload"][as="' + escapeSelectorAttributeValueInsideDoubleQuotes(as) + '"]';
          "image" === as ? options2 && options2.imageSrcSet ? (preloadSelector += '[imagesrcset="' + escapeSelectorAttributeValueInsideDoubleQuotes(
            options2.imageSrcSet
          ) + '"]', "string" === typeof options2.imageSizes && (preloadSelector += '[imagesizes="' + escapeSelectorAttributeValueInsideDoubleQuotes(
            options2.imageSizes
          ) + '"]')) : preloadSelector += '[href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"]' : preloadSelector += '[href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"]';
          var key = preloadSelector;
          switch (as) {
            case "style":
              key = getStyleKey(href);
              break;
            case "script":
              key = getScriptKey(href);
          }
          preloadPropsMap.has(key) || (href = assign(
            {
              rel: "preload",
              href: "image" === as && options2 && options2.imageSrcSet ? void 0 : href,
              as
            },
            options2
          ), preloadPropsMap.set(key, href), null !== ownerDocument.querySelector(preloadSelector) || "style" === as && ownerDocument.querySelector(getStylesheetSelectorFromKey(key)) || "script" === as && ownerDocument.querySelector(getScriptSelectorFromKey(key)) || (as = ownerDocument.createElement("link"), setInitialProperties(as, "link", href), markNodeAsHoistable(as), ownerDocument.head.appendChild(as)));
        }
      }
      function preloadModule(href, options2) {
        previousDispatcher.m(href, options2);
        var ownerDocument = globalDocument;
        if (ownerDocument && href) {
          var as = options2 && "string" === typeof options2.as ? options2.as : "script", preloadSelector = 'link[rel="modulepreload"][as="' + escapeSelectorAttributeValueInsideDoubleQuotes(as) + '"][href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"]', key = preloadSelector;
          switch (as) {
            case "audioworklet":
            case "paintworklet":
            case "serviceworker":
            case "sharedworker":
            case "worker":
            case "script":
              key = getScriptKey(href);
          }
          if (!preloadPropsMap.has(key) && (href = assign({ rel: "modulepreload", href }, options2), preloadPropsMap.set(key, href), null === ownerDocument.querySelector(preloadSelector))) {
            switch (as) {
              case "audioworklet":
              case "paintworklet":
              case "serviceworker":
              case "sharedworker":
              case "worker":
              case "script":
                if (ownerDocument.querySelector(getScriptSelectorFromKey(key)))
                  return;
            }
            as = ownerDocument.createElement("link");
            setInitialProperties(as, "link", href);
            markNodeAsHoistable(as);
            ownerDocument.head.appendChild(as);
          }
        }
      }
      function preinitStyle(href, precedence, options2) {
        previousDispatcher.S(href, precedence, options2);
        var ownerDocument = globalDocument;
        if (ownerDocument && href) {
          var styles = getResourcesFromRoot(ownerDocument).hoistableStyles, key = getStyleKey(href);
          precedence = precedence || "default";
          var resource = styles.get(key);
          if (!resource) {
            var state2 = { loading: 0, preload: null };
            if (resource = ownerDocument.querySelector(
              getStylesheetSelectorFromKey(key)
            ))
              state2.loading = 5;
            else {
              href = assign(
                { rel: "stylesheet", href, "data-precedence": precedence },
                options2
              );
              (options2 = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(href, options2);
              var link = resource = ownerDocument.createElement("link");
              markNodeAsHoistable(link);
              setInitialProperties(link, "link", href);
              link._p = new Promise(function(resolve, reject) {
                link.onload = resolve;
                link.onerror = reject;
              });
              link.addEventListener("load", function() {
                state2.loading |= 1;
              });
              link.addEventListener("error", function() {
                state2.loading |= 2;
              });
              state2.loading |= 4;
              insertStylesheet(resource, precedence, ownerDocument);
            }
            resource = {
              type: "stylesheet",
              instance: resource,
              count: 1,
              state: state2
            };
            styles.set(key, resource);
          }
        }
      }
      function preinitScript(src, options2) {
        previousDispatcher.X(src, options2);
        var ownerDocument = globalDocument;
        if (ownerDocument && src) {
          var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
          resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({ src, async: true }, options2), (options2 = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options2), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
            type: "script",
            instance: resource,
            count: 1,
            state: null
          }, scripts.set(key, resource));
        }
      }
      function preinitModuleScript(src, options2) {
        previousDispatcher.M(src, options2);
        var ownerDocument = globalDocument;
        if (ownerDocument && src) {
          var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
          resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({ src, async: true, type: "module" }, options2), (options2 = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options2), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
            type: "script",
            instance: resource,
            count: 1,
            state: null
          }, scripts.set(key, resource));
        }
      }
      function getResource(type, currentProps, pendingProps, currentResource) {
        var JSCompiler_inline_result = (JSCompiler_inline_result = rootInstanceStackCursor.current) ? getHoistableRoot(JSCompiler_inline_result) : null;
        if (!JSCompiler_inline_result) throw Error(formatProdErrorMessage(446));
        switch (type) {
          case "meta":
          case "title":
            return null;
          case "style":
            return "string" === typeof pendingProps.precedence && "string" === typeof pendingProps.href ? (currentProps = getStyleKey(pendingProps.href), pendingProps = getResourcesFromRoot(
              JSCompiler_inline_result
            ).hoistableStyles, currentResource = pendingProps.get(currentProps), currentResource || (currentResource = {
              type: "style",
              instance: null,
              count: 0,
              state: null
            }, pendingProps.set(currentProps, currentResource)), currentResource) : { type: "void", instance: null, count: 0, state: null };
          case "link":
            if ("stylesheet" === pendingProps.rel && "string" === typeof pendingProps.href && "string" === typeof pendingProps.precedence) {
              type = getStyleKey(pendingProps.href);
              var styles$243 = getResourcesFromRoot(
                JSCompiler_inline_result
              ).hoistableStyles, resource$244 = styles$243.get(type);
              resource$244 || (JSCompiler_inline_result = JSCompiler_inline_result.ownerDocument || JSCompiler_inline_result, resource$244 = {
                type: "stylesheet",
                instance: null,
                count: 0,
                state: { loading: 0, preload: null }
              }, styles$243.set(type, resource$244), (styles$243 = JSCompiler_inline_result.querySelector(
                getStylesheetSelectorFromKey(type)
              )) && !styles$243._p && (resource$244.instance = styles$243, resource$244.state.loading = 5), preloadPropsMap.has(type) || (pendingProps = {
                rel: "preload",
                as: "style",
                href: pendingProps.href,
                crossOrigin: pendingProps.crossOrigin,
                integrity: pendingProps.integrity,
                media: pendingProps.media,
                hrefLang: pendingProps.hrefLang,
                referrerPolicy: pendingProps.referrerPolicy
              }, preloadPropsMap.set(type, pendingProps), styles$243 || preloadStylesheet(
                JSCompiler_inline_result,
                type,
                pendingProps,
                resource$244.state
              )));
              if (currentProps && null === currentResource)
                throw Error(formatProdErrorMessage(528, ""));
              return resource$244;
            }
            if (currentProps && null !== currentResource)
              throw Error(formatProdErrorMessage(529, ""));
            return null;
          case "script":
            return currentProps = pendingProps.async, pendingProps = pendingProps.src, "string" === typeof pendingProps && currentProps && "function" !== typeof currentProps && "symbol" !== typeof currentProps ? (currentProps = getScriptKey(pendingProps), pendingProps = getResourcesFromRoot(
              JSCompiler_inline_result
            ).hoistableScripts, currentResource = pendingProps.get(currentProps), currentResource || (currentResource = {
              type: "script",
              instance: null,
              count: 0,
              state: null
            }, pendingProps.set(currentProps, currentResource)), currentResource) : { type: "void", instance: null, count: 0, state: null };
          default:
            throw Error(formatProdErrorMessage(444, type));
        }
      }
      function getStyleKey(href) {
        return 'href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"';
      }
      function getStylesheetSelectorFromKey(key) {
        return 'link[rel="stylesheet"][' + key + "]";
      }
      function stylesheetPropsFromRawProps(rawProps) {
        return assign({}, rawProps, {
          "data-precedence": rawProps.precedence,
          precedence: null
        });
      }
      function preloadStylesheet(ownerDocument, key, preloadProps, state2) {
        ownerDocument.querySelector('link[rel="preload"][as="style"][' + key + "]") ? state2.loading = 1 : (key = ownerDocument.createElement("link"), state2.preload = key, key.addEventListener("load", function() {
          return state2.loading |= 1;
        }), key.addEventListener("error", function() {
          return state2.loading |= 2;
        }), setInitialProperties(key, "link", preloadProps), markNodeAsHoistable(key), ownerDocument.head.appendChild(key));
      }
      function getScriptKey(src) {
        return '[src="' + escapeSelectorAttributeValueInsideDoubleQuotes(src) + '"]';
      }
      function getScriptSelectorFromKey(key) {
        return "script[async]" + key;
      }
      function acquireResource(hoistableRoot, resource, props) {
        resource.count++;
        if (null === resource.instance)
          switch (resource.type) {
            case "style":
              var instance = hoistableRoot.querySelector(
                'style[data-href~="' + escapeSelectorAttributeValueInsideDoubleQuotes(props.href) + '"]'
              );
              if (instance)
                return resource.instance = instance, markNodeAsHoistable(instance), instance;
              var styleProps = assign({}, props, {
                "data-href": props.href,
                "data-precedence": props.precedence,
                href: null,
                precedence: null
              });
              instance = (hoistableRoot.ownerDocument || hoistableRoot).createElement(
                "style"
              );
              markNodeAsHoistable(instance);
              setInitialProperties(instance, "style", styleProps);
              insertStylesheet(instance, props.precedence, hoistableRoot);
              return resource.instance = instance;
            case "stylesheet":
              styleProps = getStyleKey(props.href);
              var instance$249 = hoistableRoot.querySelector(
                getStylesheetSelectorFromKey(styleProps)
              );
              if (instance$249)
                return resource.state.loading |= 4, resource.instance = instance$249, markNodeAsHoistable(instance$249), instance$249;
              instance = stylesheetPropsFromRawProps(props);
              (styleProps = preloadPropsMap.get(styleProps)) && adoptPreloadPropsForStylesheet(instance, styleProps);
              instance$249 = (hoistableRoot.ownerDocument || hoistableRoot).createElement("link");
              markNodeAsHoistable(instance$249);
              var linkInstance = instance$249;
              linkInstance._p = new Promise(function(resolve, reject) {
                linkInstance.onload = resolve;
                linkInstance.onerror = reject;
              });
              setInitialProperties(instance$249, "link", instance);
              resource.state.loading |= 4;
              insertStylesheet(instance$249, props.precedence, hoistableRoot);
              return resource.instance = instance$249;
            case "script":
              instance$249 = getScriptKey(props.src);
              if (styleProps = hoistableRoot.querySelector(
                getScriptSelectorFromKey(instance$249)
              ))
                return resource.instance = styleProps, markNodeAsHoistable(styleProps), styleProps;
              instance = props;
              if (styleProps = preloadPropsMap.get(instance$249))
                instance = assign({}, props), adoptPreloadPropsForScript(instance, styleProps);
              hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
              styleProps = hoistableRoot.createElement("script");
              markNodeAsHoistable(styleProps);
              setInitialProperties(styleProps, "link", instance);
              hoistableRoot.head.appendChild(styleProps);
              return resource.instance = styleProps;
            case "void":
              return null;
            default:
              throw Error(formatProdErrorMessage(443, resource.type));
          }
        else
          "stylesheet" === resource.type && 0 === (resource.state.loading & 4) && (instance = resource.instance, resource.state.loading |= 4, insertStylesheet(instance, props.precedence, hoistableRoot));
        return resource.instance;
      }
      function insertStylesheet(instance, precedence, root2) {
        for (var nodes = root2.querySelectorAll(
          'link[rel="stylesheet"][data-precedence],style[data-precedence]'
        ), last = nodes.length ? nodes[nodes.length - 1] : null, prior = last, i = 0; i < nodes.length; i++) {
          var node = nodes[i];
          if (node.dataset.precedence === precedence) prior = node;
          else if (prior !== last) break;
        }
        prior ? prior.parentNode.insertBefore(instance, prior.nextSibling) : (precedence = 9 === root2.nodeType ? root2.head : root2, precedence.insertBefore(instance, precedence.firstChild));
      }
      function adoptPreloadPropsForStylesheet(stylesheetProps, preloadProps) {
        null == stylesheetProps.crossOrigin && (stylesheetProps.crossOrigin = preloadProps.crossOrigin);
        null == stylesheetProps.referrerPolicy && (stylesheetProps.referrerPolicy = preloadProps.referrerPolicy);
        null == stylesheetProps.title && (stylesheetProps.title = preloadProps.title);
      }
      function adoptPreloadPropsForScript(scriptProps, preloadProps) {
        null == scriptProps.crossOrigin && (scriptProps.crossOrigin = preloadProps.crossOrigin);
        null == scriptProps.referrerPolicy && (scriptProps.referrerPolicy = preloadProps.referrerPolicy);
        null == scriptProps.integrity && (scriptProps.integrity = preloadProps.integrity);
      }
      var tagCaches = null;
      function getHydratableHoistableCache(type, keyAttribute, ownerDocument) {
        if (null === tagCaches) {
          var cache3 = /* @__PURE__ */ new Map();
          var caches = tagCaches = /* @__PURE__ */ new Map();
          caches.set(ownerDocument, cache3);
        } else
          caches = tagCaches, cache3 = caches.get(ownerDocument), cache3 || (cache3 = /* @__PURE__ */ new Map(), caches.set(ownerDocument, cache3));
        if (cache3.has(type)) return cache3;
        cache3.set(type, null);
        ownerDocument = ownerDocument.getElementsByTagName(type);
        for (caches = 0; caches < ownerDocument.length; caches++) {
          var node = ownerDocument[caches];
          if (!(node[internalHoistableMarker] || node[internalInstanceKey] || "link" === type && "stylesheet" === node.getAttribute("rel")) && "http://www.w3.org/2000/svg" !== node.namespaceURI) {
            var nodeKey = node.getAttribute(keyAttribute) || "";
            nodeKey = type + nodeKey;
            var existing = cache3.get(nodeKey);
            existing ? existing.push(node) : cache3.set(nodeKey, [node]);
          }
        }
        return cache3;
      }
      function mountHoistable(hoistableRoot, type, instance) {
        hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
        hoistableRoot.head.insertBefore(
          instance,
          "title" === type ? hoistableRoot.querySelector("head > title") : null
        );
      }
      function isHostHoistableType(type, props, hostContext) {
        if (1 === hostContext || null != props.itemProp) return false;
        switch (type) {
          case "meta":
          case "title":
            return true;
          case "style":
            if ("string" !== typeof props.precedence || "string" !== typeof props.href || "" === props.href)
              break;
            return true;
          case "link":
            if ("string" !== typeof props.rel || "string" !== typeof props.href || "" === props.href || props.onLoad || props.onError)
              break;
            switch (props.rel) {
              case "stylesheet":
                return type = props.disabled, "string" === typeof props.precedence && null == type;
              default:
                return true;
            }
          case "script":
            if (props.async && "function" !== typeof props.async && "symbol" !== typeof props.async && !props.onLoad && !props.onError && props.src && "string" === typeof props.src)
              return true;
        }
        return false;
      }
      function preloadResource(resource) {
        return "stylesheet" === resource.type && 0 === (resource.state.loading & 3) ? false : true;
      }
      function suspendResource(state2, hoistableRoot, resource, props) {
        if ("stylesheet" === resource.type && ("string" !== typeof props.media || false !== matchMedia(props.media).matches) && 0 === (resource.state.loading & 4)) {
          if (null === resource.instance) {
            var key = getStyleKey(props.href), instance = hoistableRoot.querySelector(
              getStylesheetSelectorFromKey(key)
            );
            if (instance) {
              hoistableRoot = instance._p;
              null !== hoistableRoot && "object" === typeof hoistableRoot && "function" === typeof hoistableRoot.then && (state2.count++, state2 = onUnsuspend.bind(state2), hoistableRoot.then(state2, state2));
              resource.state.loading |= 4;
              resource.instance = instance;
              markNodeAsHoistable(instance);
              return;
            }
            instance = hoistableRoot.ownerDocument || hoistableRoot;
            props = stylesheetPropsFromRawProps(props);
            (key = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(props, key);
            instance = instance.createElement("link");
            markNodeAsHoistable(instance);
            var linkInstance = instance;
            linkInstance._p = new Promise(function(resolve, reject) {
              linkInstance.onload = resolve;
              linkInstance.onerror = reject;
            });
            setInitialProperties(instance, "link", props);
            resource.instance = instance;
          }
          null === state2.stylesheets && (state2.stylesheets = /* @__PURE__ */ new Map());
          state2.stylesheets.set(resource, hoistableRoot);
          (hoistableRoot = resource.state.preload) && 0 === (resource.state.loading & 3) && (state2.count++, resource = onUnsuspend.bind(state2), hoistableRoot.addEventListener("load", resource), hoistableRoot.addEventListener("error", resource));
        }
      }
      var estimatedBytesWithinLimit = 0;
      function waitForCommitToBeReady(state2, timeoutOffset) {
        state2.stylesheets && 0 === state2.count && insertSuspendedStylesheets(state2, state2.stylesheets);
        return 0 < state2.count || 0 < state2.imgCount ? function(commit2) {
          var stylesheetTimer = setTimeout(function() {
            state2.stylesheets && insertSuspendedStylesheets(state2, state2.stylesheets);
            if (state2.unsuspend) {
              var unsuspend = state2.unsuspend;
              state2.unsuspend = null;
              unsuspend();
            }
          }, 6e4 + timeoutOffset);
          0 < state2.imgBytes && 0 === estimatedBytesWithinLimit && (estimatedBytesWithinLimit = 62500 * estimateBandwidth());
          var imgTimer = setTimeout(
            function() {
              state2.waitingForImages = false;
              if (0 === state2.count && (state2.stylesheets && insertSuspendedStylesheets(state2, state2.stylesheets), state2.unsuspend)) {
                var unsuspend = state2.unsuspend;
                state2.unsuspend = null;
                unsuspend();
              }
            },
            (state2.imgBytes > estimatedBytesWithinLimit ? 50 : 800) + timeoutOffset
          );
          state2.unsuspend = commit2;
          return function() {
            state2.unsuspend = null;
            clearTimeout(stylesheetTimer);
            clearTimeout(imgTimer);
          };
        } : null;
      }
      function onUnsuspend() {
        this.count--;
        if (0 === this.count && (0 === this.imgCount || !this.waitingForImages)) {
          if (this.stylesheets) insertSuspendedStylesheets(this, this.stylesheets);
          else if (this.unsuspend) {
            var unsuspend = this.unsuspend;
            this.unsuspend = null;
            unsuspend();
          }
        }
      }
      var precedencesByRoot = null;
      function insertSuspendedStylesheets(state2, resources) {
        state2.stylesheets = null;
        null !== state2.unsuspend && (state2.count++, precedencesByRoot = /* @__PURE__ */ new Map(), resources.forEach(insertStylesheetIntoRoot, state2), precedencesByRoot = null, onUnsuspend.call(state2));
      }
      function insertStylesheetIntoRoot(root2, resource) {
        if (!(resource.state.loading & 4)) {
          var precedences = precedencesByRoot.get(root2);
          if (precedences) var last = precedences.get(null);
          else {
            precedences = /* @__PURE__ */ new Map();
            precedencesByRoot.set(root2, precedences);
            for (var nodes = root2.querySelectorAll(
              "link[data-precedence],style[data-precedence]"
            ), i = 0; i < nodes.length; i++) {
              var node = nodes[i];
              if ("LINK" === node.nodeName || "not all" !== node.getAttribute("media"))
                precedences.set(node.dataset.precedence, node), last = node;
            }
            last && precedences.set(null, last);
          }
          nodes = resource.instance;
          node = nodes.getAttribute("data-precedence");
          i = precedences.get(node) || last;
          i === last && precedences.set(null, nodes);
          precedences.set(node, nodes);
          this.count++;
          last = onUnsuspend.bind(this);
          nodes.addEventListener("load", last);
          nodes.addEventListener("error", last);
          i ? i.parentNode.insertBefore(nodes, i.nextSibling) : (root2 = 9 === root2.nodeType ? root2.head : root2, root2.insertBefore(nodes, root2.firstChild));
          resource.state.loading |= 4;
        }
      }
      var HostTransitionContext = {
        $$typeof: REACT_CONTEXT_TYPE,
        Provider: null,
        Consumer: null,
        _currentValue: sharedNotPendingObject,
        _currentValue2: sharedNotPendingObject,
        _threadCount: 0
      };
      function FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState) {
        this.tag = 1;
        this.containerInfo = containerInfo;
        this.pingCache = this.current = this.pendingChildren = null;
        this.timeoutHandle = -1;
        this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null;
        this.callbackPriority = 0;
        this.expirationTimes = createLaneMap(-1);
        this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0;
        this.entanglements = createLaneMap(0);
        this.hiddenUpdates = createLaneMap(null);
        this.identifierPrefix = identifierPrefix;
        this.onUncaughtError = onUncaughtError;
        this.onCaughtError = onCaughtError;
        this.onRecoverableError = onRecoverableError;
        this.pooledCache = null;
        this.pooledCacheLanes = 0;
        this.formState = formState;
        this.incompleteTransitions = /* @__PURE__ */ new Map();
      }
      function createFiberRoot(containerInfo, tag, hydrate, initialChildren, hydrationCallbacks, isStrictMode, identifierPrefix, formState, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator) {
        containerInfo = new FiberRootNode(
          containerInfo,
          tag,
          hydrate,
          identifierPrefix,
          onUncaughtError,
          onCaughtError,
          onRecoverableError,
          onDefaultTransitionIndicator,
          formState
        );
        tag = 1;
        true === isStrictMode && (tag |= 24);
        isStrictMode = createFiberImplClass(3, null, null, tag);
        containerInfo.current = isStrictMode;
        isStrictMode.stateNode = containerInfo;
        tag = createCache();
        tag.refCount++;
        containerInfo.pooledCache = tag;
        tag.refCount++;
        isStrictMode.memoizedState = {
          element: initialChildren,
          isDehydrated: hydrate,
          cache: tag
        };
        initializeUpdateQueue(isStrictMode);
        return containerInfo;
      }
      function getContextForSubtree(parentComponent) {
        if (!parentComponent) return emptyContextObject;
        parentComponent = emptyContextObject;
        return parentComponent;
      }
      function updateContainerImpl(rootFiber, lane, element, container, parentComponent, callback) {
        parentComponent = getContextForSubtree(parentComponent);
        null === container.context ? container.context = parentComponent : container.pendingContext = parentComponent;
        container = createUpdate(lane);
        container.payload = { element };
        callback = void 0 === callback ? null : callback;
        null !== callback && (container.callback = callback);
        element = enqueueUpdate(rootFiber, container, lane);
        null !== element && (scheduleUpdateOnFiber(element, rootFiber, lane), entangleTransitions(element, rootFiber, lane));
      }
      function markRetryLaneImpl(fiber, retryLane) {
        fiber = fiber.memoizedState;
        if (null !== fiber && null !== fiber.dehydrated) {
          var a = fiber.retryLane;
          fiber.retryLane = 0 !== a && a < retryLane ? a : retryLane;
        }
      }
      function markRetryLaneIfNotHydrated(fiber, retryLane) {
        markRetryLaneImpl(fiber, retryLane);
        (fiber = fiber.alternate) && markRetryLaneImpl(fiber, retryLane);
      }
      function attemptContinuousHydration(fiber) {
        if (13 === fiber.tag || 31 === fiber.tag) {
          var root2 = enqueueConcurrentRenderForLane(fiber, 67108864);
          null !== root2 && scheduleUpdateOnFiber(root2, fiber, 67108864);
          markRetryLaneIfNotHydrated(fiber, 67108864);
        }
      }
      function attemptHydrationAtCurrentPriority(fiber) {
        if (13 === fiber.tag || 31 === fiber.tag) {
          var lane = requestUpdateLane();
          lane = getBumpedLaneForHydrationByLane(lane);
          var root2 = enqueueConcurrentRenderForLane(fiber, lane);
          null !== root2 && scheduleUpdateOnFiber(root2, fiber, lane);
          markRetryLaneIfNotHydrated(fiber, lane);
        }
      }
      var _enabled = true;
      function dispatchDiscreteEvent(domEventName, eventSystemFlags, container, nativeEvent) {
        var prevTransition = ReactSharedInternals.T;
        ReactSharedInternals.T = null;
        var previousPriority = ReactDOMSharedInternals.p;
        try {
          ReactDOMSharedInternals.p = 2, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
        } finally {
          ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
        }
      }
      function dispatchContinuousEvent(domEventName, eventSystemFlags, container, nativeEvent) {
        var prevTransition = ReactSharedInternals.T;
        ReactSharedInternals.T = null;
        var previousPriority = ReactDOMSharedInternals.p;
        try {
          ReactDOMSharedInternals.p = 8, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
        } finally {
          ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
        }
      }
      function dispatchEvent(domEventName, eventSystemFlags, targetContainer, nativeEvent) {
        if (_enabled) {
          var blockedOn = findInstanceBlockingEvent(nativeEvent);
          if (null === blockedOn)
            dispatchEventForPluginEventSystem(
              domEventName,
              eventSystemFlags,
              nativeEvent,
              return_targetInst,
              targetContainer
            ), clearIfContinuousEvent(domEventName, nativeEvent);
          else if (queueIfContinuousEvent(
            blockedOn,
            domEventName,
            eventSystemFlags,
            targetContainer,
            nativeEvent
          ))
            nativeEvent.stopPropagation();
          else if (clearIfContinuousEvent(domEventName, nativeEvent), eventSystemFlags & 4 && -1 < discreteReplayableEvents.indexOf(domEventName)) {
            for (; null !== blockedOn; ) {
              var fiber = getInstanceFromNode(blockedOn);
              if (null !== fiber)
                switch (fiber.tag) {
                  case 3:
                    fiber = fiber.stateNode;
                    if (fiber.current.memoizedState.isDehydrated) {
                      var lanes = getHighestPriorityLanes(fiber.pendingLanes);
                      if (0 !== lanes) {
                        var root2 = fiber;
                        root2.pendingLanes |= 2;
                        for (root2.entangledLanes |= 2; lanes; ) {
                          var lane = 1 << 31 - clz32(lanes);
                          root2.entanglements[1] |= lane;
                          lanes &= ~lane;
                        }
                        ensureRootIsScheduled(fiber);
                        0 === (executionContext & 6) && (workInProgressRootRenderTargetTime = now() + 500, flushSyncWorkAcrossRoots_impl(0, false));
                      }
                    }
                    break;
                  case 31:
                  case 13:
                    root2 = enqueueConcurrentRenderForLane(fiber, 2), null !== root2 && scheduleUpdateOnFiber(root2, fiber, 2), flushSyncWork$1(), markRetryLaneIfNotHydrated(fiber, 2);
                }
              fiber = findInstanceBlockingEvent(nativeEvent);
              null === fiber && dispatchEventForPluginEventSystem(
                domEventName,
                eventSystemFlags,
                nativeEvent,
                return_targetInst,
                targetContainer
              );
              if (fiber === blockedOn) break;
              blockedOn = fiber;
            }
            null !== blockedOn && nativeEvent.stopPropagation();
          } else
            dispatchEventForPluginEventSystem(
              domEventName,
              eventSystemFlags,
              nativeEvent,
              null,
              targetContainer
            );
        }
      }
      function findInstanceBlockingEvent(nativeEvent) {
        nativeEvent = getEventTarget(nativeEvent);
        return findInstanceBlockingTarget(nativeEvent);
      }
      var return_targetInst = null;
      function findInstanceBlockingTarget(targetNode) {
        return_targetInst = null;
        targetNode = getClosestInstanceFromNode(targetNode);
        if (null !== targetNode) {
          var nearestMounted = getNearestMountedFiber(targetNode);
          if (null === nearestMounted) targetNode = null;
          else {
            var tag = nearestMounted.tag;
            if (13 === tag) {
              targetNode = getSuspenseInstanceFromFiber(nearestMounted);
              if (null !== targetNode) return targetNode;
              targetNode = null;
            } else if (31 === tag) {
              targetNode = getActivityInstanceFromFiber(nearestMounted);
              if (null !== targetNode) return targetNode;
              targetNode = null;
            } else if (3 === tag) {
              if (nearestMounted.stateNode.current.memoizedState.isDehydrated)
                return 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
              targetNode = null;
            } else nearestMounted !== targetNode && (targetNode = null);
          }
        }
        return_targetInst = targetNode;
        return null;
      }
      function getEventPriority(domEventName) {
        switch (domEventName) {
          case "beforetoggle":
          case "cancel":
          case "click":
          case "close":
          case "contextmenu":
          case "copy":
          case "cut":
          case "auxclick":
          case "dblclick":
          case "dragend":
          case "dragstart":
          case "drop":
          case "focusin":
          case "focusout":
          case "input":
          case "invalid":
          case "keydown":
          case "keypress":
          case "keyup":
          case "mousedown":
          case "mouseup":
          case "paste":
          case "pause":
          case "play":
          case "pointercancel":
          case "pointerdown":
          case "pointerup":
          case "ratechange":
          case "reset":
          case "resize":
          case "seeked":
          case "submit":
          case "toggle":
          case "touchcancel":
          case "touchend":
          case "touchstart":
          case "volumechange":
          case "change":
          case "selectionchange":
          case "textInput":
          case "compositionstart":
          case "compositionend":
          case "compositionupdate":
          case "beforeblur":
          case "afterblur":
          case "beforeinput":
          case "blur":
          case "fullscreenchange":
          case "focus":
          case "hashchange":
          case "popstate":
          case "select":
          case "selectstart":
            return 2;
          case "drag":
          case "dragenter":
          case "dragexit":
          case "dragleave":
          case "dragover":
          case "mousemove":
          case "mouseout":
          case "mouseover":
          case "pointermove":
          case "pointerout":
          case "pointerover":
          case "scroll":
          case "touchmove":
          case "wheel":
          case "mouseenter":
          case "mouseleave":
          case "pointerenter":
          case "pointerleave":
            return 8;
          case "message":
            switch (getCurrentPriorityLevel()) {
              case ImmediatePriority:
                return 2;
              case UserBlockingPriority:
                return 8;
              case NormalPriority$1:
              case LowPriority:
                return 32;
              case IdlePriority:
                return 268435456;
              default:
                return 32;
            }
          default:
            return 32;
        }
      }
      var hasScheduledReplayAttempt = false;
      var queuedFocus = null;
      var queuedDrag = null;
      var queuedMouse = null;
      var queuedPointers = /* @__PURE__ */ new Map();
      var queuedPointerCaptures = /* @__PURE__ */ new Map();
      var queuedExplicitHydrationTargets = [];
      var discreteReplayableEvents = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(
        " "
      );
      function clearIfContinuousEvent(domEventName, nativeEvent) {
        switch (domEventName) {
          case "focusin":
          case "focusout":
            queuedFocus = null;
            break;
          case "dragenter":
          case "dragleave":
            queuedDrag = null;
            break;
          case "mouseover":
          case "mouseout":
            queuedMouse = null;
            break;
          case "pointerover":
          case "pointerout":
            queuedPointers.delete(nativeEvent.pointerId);
            break;
          case "gotpointercapture":
          case "lostpointercapture":
            queuedPointerCaptures.delete(nativeEvent.pointerId);
        }
      }
      function accumulateOrCreateContinuousQueuedReplayableEvent(existingQueuedEvent, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
        if (null === existingQueuedEvent || existingQueuedEvent.nativeEvent !== nativeEvent)
          return existingQueuedEvent = {
            blockedOn,
            domEventName,
            eventSystemFlags,
            nativeEvent,
            targetContainers: [targetContainer]
          }, null !== blockedOn && (blockedOn = getInstanceFromNode(blockedOn), null !== blockedOn && attemptContinuousHydration(blockedOn)), existingQueuedEvent;
        existingQueuedEvent.eventSystemFlags |= eventSystemFlags;
        blockedOn = existingQueuedEvent.targetContainers;
        null !== targetContainer && -1 === blockedOn.indexOf(targetContainer) && blockedOn.push(targetContainer);
        return existingQueuedEvent;
      }
      function queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
        switch (domEventName) {
          case "focusin":
            return queuedFocus = accumulateOrCreateContinuousQueuedReplayableEvent(
              queuedFocus,
              blockedOn,
              domEventName,
              eventSystemFlags,
              targetContainer,
              nativeEvent
            ), true;
          case "dragenter":
            return queuedDrag = accumulateOrCreateContinuousQueuedReplayableEvent(
              queuedDrag,
              blockedOn,
              domEventName,
              eventSystemFlags,
              targetContainer,
              nativeEvent
            ), true;
          case "mouseover":
            return queuedMouse = accumulateOrCreateContinuousQueuedReplayableEvent(
              queuedMouse,
              blockedOn,
              domEventName,
              eventSystemFlags,
              targetContainer,
              nativeEvent
            ), true;
          case "pointerover":
            var pointerId = nativeEvent.pointerId;
            queuedPointers.set(
              pointerId,
              accumulateOrCreateContinuousQueuedReplayableEvent(
                queuedPointers.get(pointerId) || null,
                blockedOn,
                domEventName,
                eventSystemFlags,
                targetContainer,
                nativeEvent
              )
            );
            return true;
          case "gotpointercapture":
            return pointerId = nativeEvent.pointerId, queuedPointerCaptures.set(
              pointerId,
              accumulateOrCreateContinuousQueuedReplayableEvent(
                queuedPointerCaptures.get(pointerId) || null,
                blockedOn,
                domEventName,
                eventSystemFlags,
                targetContainer,
                nativeEvent
              )
            ), true;
        }
        return false;
      }
      function attemptExplicitHydrationTarget(queuedTarget) {
        var targetInst = getClosestInstanceFromNode(queuedTarget.target);
        if (null !== targetInst) {
          var nearestMounted = getNearestMountedFiber(targetInst);
          if (null !== nearestMounted) {
            if (targetInst = nearestMounted.tag, 13 === targetInst) {
              if (targetInst = getSuspenseInstanceFromFiber(nearestMounted), null !== targetInst) {
                queuedTarget.blockedOn = targetInst;
                runWithPriority(queuedTarget.priority, function() {
                  attemptHydrationAtCurrentPriority(nearestMounted);
                });
                return;
              }
            } else if (31 === targetInst) {
              if (targetInst = getActivityInstanceFromFiber(nearestMounted), null !== targetInst) {
                queuedTarget.blockedOn = targetInst;
                runWithPriority(queuedTarget.priority, function() {
                  attemptHydrationAtCurrentPriority(nearestMounted);
                });
                return;
              }
            } else if (3 === targetInst && nearestMounted.stateNode.current.memoizedState.isDehydrated) {
              queuedTarget.blockedOn = 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
              return;
            }
          }
        }
        queuedTarget.blockedOn = null;
      }
      function attemptReplayContinuousQueuedEvent(queuedEvent) {
        if (null !== queuedEvent.blockedOn) return false;
        for (var targetContainers = queuedEvent.targetContainers; 0 < targetContainers.length; ) {
          var nextBlockedOn = findInstanceBlockingEvent(queuedEvent.nativeEvent);
          if (null === nextBlockedOn) {
            nextBlockedOn = queuedEvent.nativeEvent;
            var nativeEventClone = new nextBlockedOn.constructor(
              nextBlockedOn.type,
              nextBlockedOn
            );
            currentReplayingEvent = nativeEventClone;
            nextBlockedOn.target.dispatchEvent(nativeEventClone);
            currentReplayingEvent = null;
          } else
            return targetContainers = getInstanceFromNode(nextBlockedOn), null !== targetContainers && attemptContinuousHydration(targetContainers), queuedEvent.blockedOn = nextBlockedOn, false;
          targetContainers.shift();
        }
        return true;
      }
      function attemptReplayContinuousQueuedEventInMap(queuedEvent, key, map) {
        attemptReplayContinuousQueuedEvent(queuedEvent) && map.delete(key);
      }
      function replayUnblockedEvents() {
        hasScheduledReplayAttempt = false;
        null !== queuedFocus && attemptReplayContinuousQueuedEvent(queuedFocus) && (queuedFocus = null);
        null !== queuedDrag && attemptReplayContinuousQueuedEvent(queuedDrag) && (queuedDrag = null);
        null !== queuedMouse && attemptReplayContinuousQueuedEvent(queuedMouse) && (queuedMouse = null);
        queuedPointers.forEach(attemptReplayContinuousQueuedEventInMap);
        queuedPointerCaptures.forEach(attemptReplayContinuousQueuedEventInMap);
      }
      function scheduleCallbackIfUnblocked(queuedEvent, unblocked) {
        queuedEvent.blockedOn === unblocked && (queuedEvent.blockedOn = null, hasScheduledReplayAttempt || (hasScheduledReplayAttempt = true, Scheduler.unstable_scheduleCallback(
          Scheduler.unstable_NormalPriority,
          replayUnblockedEvents
        )));
      }
      var lastScheduledReplayQueue = null;
      function scheduleReplayQueueIfNeeded(formReplayingQueue) {
        lastScheduledReplayQueue !== formReplayingQueue && (lastScheduledReplayQueue = formReplayingQueue, Scheduler.unstable_scheduleCallback(
          Scheduler.unstable_NormalPriority,
          function() {
            lastScheduledReplayQueue === formReplayingQueue && (lastScheduledReplayQueue = null);
            for (var i = 0; i < formReplayingQueue.length; i += 3) {
              var form = formReplayingQueue[i], submitterOrAction = formReplayingQueue[i + 1], formData = formReplayingQueue[i + 2];
              if ("function" !== typeof submitterOrAction)
                if (null === findInstanceBlockingTarget(submitterOrAction || form))
                  continue;
                else break;
              var formInst = getInstanceFromNode(form);
              null !== formInst && (formReplayingQueue.splice(i, 3), i -= 3, startHostTransition(
                formInst,
                {
                  pending: true,
                  data: formData,
                  method: form.method,
                  action: submitterOrAction
                },
                submitterOrAction,
                formData
              ));
            }
          }
        ));
      }
      function retryIfBlockedOn(unblocked) {
        function unblock(queuedEvent) {
          return scheduleCallbackIfUnblocked(queuedEvent, unblocked);
        }
        null !== queuedFocus && scheduleCallbackIfUnblocked(queuedFocus, unblocked);
        null !== queuedDrag && scheduleCallbackIfUnblocked(queuedDrag, unblocked);
        null !== queuedMouse && scheduleCallbackIfUnblocked(queuedMouse, unblocked);
        queuedPointers.forEach(unblock);
        queuedPointerCaptures.forEach(unblock);
        for (var i = 0; i < queuedExplicitHydrationTargets.length; i++) {
          var queuedTarget = queuedExplicitHydrationTargets[i];
          queuedTarget.blockedOn === unblocked && (queuedTarget.blockedOn = null);
        }
        for (; 0 < queuedExplicitHydrationTargets.length && (i = queuedExplicitHydrationTargets[0], null === i.blockedOn); )
          attemptExplicitHydrationTarget(i), null === i.blockedOn && queuedExplicitHydrationTargets.shift();
        i = (unblocked.ownerDocument || unblocked).$$reactFormReplay;
        if (null != i)
          for (queuedTarget = 0; queuedTarget < i.length; queuedTarget += 3) {
            var form = i[queuedTarget], submitterOrAction = i[queuedTarget + 1], formProps = form[internalPropsKey] || null;
            if ("function" === typeof submitterOrAction)
              formProps || scheduleReplayQueueIfNeeded(i);
            else if (formProps) {
              var action = null;
              if (submitterOrAction && submitterOrAction.hasAttribute("formAction"))
                if (form = submitterOrAction, formProps = submitterOrAction[internalPropsKey] || null)
                  action = formProps.formAction;
                else {
                  if (null !== findInstanceBlockingTarget(form)) continue;
                }
              else action = formProps.action;
              "function" === typeof action ? i[queuedTarget + 1] = action : (i.splice(queuedTarget, 3), queuedTarget -= 3);
              scheduleReplayQueueIfNeeded(i);
            }
          }
      }
      function defaultOnDefaultTransitionIndicator() {
        function handleNavigate(event) {
          event.canIntercept && "react-transition" === event.info && event.intercept({
            handler: function() {
              return new Promise(function(resolve) {
                return pendingResolve = resolve;
              });
            },
            focusReset: "manual",
            scroll: "manual"
          });
        }
        function handleNavigateComplete() {
          null !== pendingResolve && (pendingResolve(), pendingResolve = null);
          isCancelled || setTimeout(startFakeNavigation, 20);
        }
        function startFakeNavigation() {
          if (!isCancelled && !navigation.transition) {
            var currentEntry = navigation.currentEntry;
            currentEntry && null != currentEntry.url && navigation.navigate(currentEntry.url, {
              state: currentEntry.getState(),
              info: "react-transition",
              history: "replace"
            });
          }
        }
        if ("object" === typeof navigation) {
          var isCancelled = false, pendingResolve = null;
          navigation.addEventListener("navigate", handleNavigate);
          navigation.addEventListener("navigatesuccess", handleNavigateComplete);
          navigation.addEventListener("navigateerror", handleNavigateComplete);
          setTimeout(startFakeNavigation, 100);
          return function() {
            isCancelled = true;
            navigation.removeEventListener("navigate", handleNavigate);
            navigation.removeEventListener("navigatesuccess", handleNavigateComplete);
            navigation.removeEventListener("navigateerror", handleNavigateComplete);
            null !== pendingResolve && (pendingResolve(), pendingResolve = null);
          };
        }
      }
      function ReactDOMRoot(internalRoot) {
        this._internalRoot = internalRoot;
      }
      ReactDOMHydrationRoot.prototype.render = ReactDOMRoot.prototype.render = function(children) {
        var root2 = this._internalRoot;
        if (null === root2) throw Error(formatProdErrorMessage(409));
        var current = root2.current, lane = requestUpdateLane();
        updateContainerImpl(current, lane, children, root2, null, null);
      };
      ReactDOMHydrationRoot.prototype.unmount = ReactDOMRoot.prototype.unmount = function() {
        var root2 = this._internalRoot;
        if (null !== root2) {
          this._internalRoot = null;
          var container = root2.containerInfo;
          updateContainerImpl(root2.current, 2, null, root2, null, null);
          flushSyncWork$1();
          container[internalContainerInstanceKey] = null;
        }
      };
      function ReactDOMHydrationRoot(internalRoot) {
        this._internalRoot = internalRoot;
      }
      ReactDOMHydrationRoot.prototype.unstable_scheduleHydration = function(target) {
        if (target) {
          var updatePriority = resolveUpdatePriority();
          target = { blockedOn: null, target, priority: updatePriority };
          for (var i = 0; i < queuedExplicitHydrationTargets.length && 0 !== updatePriority && updatePriority < queuedExplicitHydrationTargets[i].priority; i++) ;
          queuedExplicitHydrationTargets.splice(i, 0, target);
          0 === i && attemptExplicitHydrationTarget(target);
        }
      };
      var isomorphicReactPackageVersion$jscomp$inline_1840 = React11.version;
      if ("19.2.8" !== isomorphicReactPackageVersion$jscomp$inline_1840)
        throw Error(
          formatProdErrorMessage(
            527,
            isomorphicReactPackageVersion$jscomp$inline_1840,
            "19.2.8"
          )
        );
      ReactDOMSharedInternals.findDOMNode = function(componentOrElement) {
        var fiber = componentOrElement._reactInternals;
        if (void 0 === fiber) {
          if ("function" === typeof componentOrElement.render)
            throw Error(formatProdErrorMessage(188));
          componentOrElement = Object.keys(componentOrElement).join(",");
          throw Error(formatProdErrorMessage(268, componentOrElement));
        }
        componentOrElement = findCurrentFiberUsingSlowPath(fiber);
        componentOrElement = null !== componentOrElement ? findCurrentHostFiberImpl(componentOrElement) : null;
        componentOrElement = null === componentOrElement ? null : componentOrElement.stateNode;
        return componentOrElement;
      };
      var internals$jscomp$inline_2347 = {
        bundleType: 0,
        version: "19.2.8",
        rendererPackageName: "react-dom",
        currentDispatcherRef: ReactSharedInternals,
        reconcilerVersion: "19.2.8"
      };
      if ("undefined" !== typeof __REACT_DEVTOOLS_GLOBAL_HOOK__) {
        hook$jscomp$inline_2348 = __REACT_DEVTOOLS_GLOBAL_HOOK__;
        if (!hook$jscomp$inline_2348.isDisabled && hook$jscomp$inline_2348.supportsFiber)
          try {
            rendererID = hook$jscomp$inline_2348.inject(
              internals$jscomp$inline_2347
            ), injectedHook = hook$jscomp$inline_2348;
          } catch (err) {
          }
      }
      var hook$jscomp$inline_2348;
      exports.createRoot = function(container, options2) {
        if (!isValidContainer(container)) throw Error(formatProdErrorMessage(299));
        var isStrictMode = false, identifierPrefix = "", onUncaughtError = defaultOnUncaughtError, onCaughtError = defaultOnCaughtError, onRecoverableError = defaultOnRecoverableError;
        null !== options2 && void 0 !== options2 && (true === options2.unstable_strictMode && (isStrictMode = true), void 0 !== options2.identifierPrefix && (identifierPrefix = options2.identifierPrefix), void 0 !== options2.onUncaughtError && (onUncaughtError = options2.onUncaughtError), void 0 !== options2.onCaughtError && (onCaughtError = options2.onCaughtError), void 0 !== options2.onRecoverableError && (onRecoverableError = options2.onRecoverableError));
        options2 = createFiberRoot(
          container,
          1,
          false,
          null,
          null,
          isStrictMode,
          identifierPrefix,
          null,
          onUncaughtError,
          onCaughtError,
          onRecoverableError,
          defaultOnDefaultTransitionIndicator
        );
        container[internalContainerInstanceKey] = options2.current;
        listenToAllSupportedEvents(container);
        return new ReactDOMRoot(options2);
      };
      exports.hydrateRoot = function(container, initialChildren, options2) {
        if (!isValidContainer(container)) throw Error(formatProdErrorMessage(299));
        var isStrictMode = false, identifierPrefix = "", onUncaughtError = defaultOnUncaughtError, onCaughtError = defaultOnCaughtError, onRecoverableError = defaultOnRecoverableError, formState = null;
        null !== options2 && void 0 !== options2 && (true === options2.unstable_strictMode && (isStrictMode = true), void 0 !== options2.identifierPrefix && (identifierPrefix = options2.identifierPrefix), void 0 !== options2.onUncaughtError && (onUncaughtError = options2.onUncaughtError), void 0 !== options2.onCaughtError && (onCaughtError = options2.onCaughtError), void 0 !== options2.onRecoverableError && (onRecoverableError = options2.onRecoverableError), void 0 !== options2.formState && (formState = options2.formState));
        initialChildren = createFiberRoot(
          container,
          1,
          true,
          initialChildren,
          null != options2 ? options2 : null,
          isStrictMode,
          identifierPrefix,
          formState,
          onUncaughtError,
          onCaughtError,
          onRecoverableError,
          defaultOnDefaultTransitionIndicator
        );
        initialChildren.context = getContextForSubtree(null);
        options2 = initialChildren.current;
        isStrictMode = requestUpdateLane();
        isStrictMode = getBumpedLaneForHydrationByLane(isStrictMode);
        identifierPrefix = createUpdate(isStrictMode);
        identifierPrefix.callback = null;
        enqueueUpdate(options2, identifierPrefix, isStrictMode);
        options2 = isStrictMode;
        initialChildren.current.lanes = options2;
        markRootUpdated$1(initialChildren, options2);
        ensureRootIsScheduled(initialChildren);
        container[internalContainerInstanceKey] = initialChildren.current;
        listenToAllSupportedEvents(container);
        return new ReactDOMHydrationRoot(initialChildren);
      };
      exports.version = "19.2.8";
    }
  });

  // ../../../opt/npm-tools/node_modules/react-dom/client.js
  var require_client = __commonJS({
    "../../../opt/npm-tools/node_modules/react-dom/client.js"(exports, module) {
      "use strict";
      function checkDCE() {
        if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") {
          return;
        }
        if (false) {
          throw new Error("^_^");
        }
        try {
          __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
        } catch (err) {
          console.error(err);
        }
      }
      if (true) {
        checkDCE();
        module.exports = require_react_dom_client_production();
      } else {
        module.exports = null;
      }
    }
  });

  // ../../../opt/npm-tools/node_modules/react/cjs/react-jsx-runtime.production.js
  var require_react_jsx_runtime_production = __commonJS({
    "../../../opt/npm-tools/node_modules/react/cjs/react-jsx-runtime.production.js"(exports) {
      "use strict";
      var REACT_ELEMENT_TYPE = /* @__PURE__ */ Symbol.for("react.transitional.element");
      var REACT_FRAGMENT_TYPE = /* @__PURE__ */ Symbol.for("react.fragment");
      function jsxProd(type, config, maybeKey) {
        var key = null;
        void 0 !== maybeKey && (key = "" + maybeKey);
        void 0 !== config.key && (key = "" + config.key);
        if ("key" in config) {
          maybeKey = {};
          for (var propName in config)
            "key" !== propName && (maybeKey[propName] = config[propName]);
        } else maybeKey = config;
        config = maybeKey.ref;
        return {
          $$typeof: REACT_ELEMENT_TYPE,
          type,
          key,
          ref: void 0 !== config ? config : null,
          props: maybeKey
        };
      }
      exports.Fragment = REACT_FRAGMENT_TYPE;
      exports.jsx = jsxProd;
      exports.jsxs = jsxProd;
    }
  });

  // ../../../opt/npm-tools/node_modules/react/jsx-runtime.js
  var require_jsx_runtime = __commonJS({
    "../../../opt/npm-tools/node_modules/react/jsx-runtime.js"(exports, module) {
      "use strict";
      if (true) {
        module.exports = require_react_jsx_runtime_production();
      } else {
        module.exports = null;
      }
    }
  });

  // src/main.tsx
  var import_client = __toESM(require_client());

  // src/engine/drawnCache.ts
  var items = [];
  function setDrawn(list) {
    items = list;
  }
  function getDrawn(id) {
    return id ? items.find((i) => i.clipId === id) || null : null;
  }
  function allDrawn() {
    return items;
  }

  // src/store/store.ts
  var import_react = __toESM(require_react());

  // src/model/defaults.ts
  var APP_VERSION = "0.3.0";
  var FORMAT_PRESETS = [
    { id: "tiktok", label: "TikTok", width: 1080, height: 1920, ratio: "9:16" },
    { id: "shorts", label: "YouTube Shorts", width: 1080, height: 1920, ratio: "9:16" },
    { id: "reels", label: "Instagram Reels", width: 1080, height: 1920, ratio: "9:16" },
    { id: "youtube", label: "YouTube", width: 1920, height: 1080, ratio: "16:9" },
    { id: "square", label: "Quadrado", width: 1080, height: 1080, ratio: "1:1" },
    { id: "youtube4k", label: "YouTube 4K", width: 3840, height: 2160, ratio: "16:9" }
  ];
  var FPS_OPTIONS = [24, 30, 60];
  var FONTS = ["Arial", "Helvetica", "Impact", "Georgia", "Times New Roman", "Courier New", "Verdana", "Trebuchet MS", "Comic Sans MS", "Segoe UI", "Roboto"];
  function uid(prefix = "") {
    return prefix + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }
  var TRACK_LABEL = { image: "Imagem", text: "Texto", particles: "Part\xEDculas", video: "V\xEDdeo", audio: "\xC1udio", subtitle: "Legendas" };
  var AUDIO_ROLE_LABEL = { music: "M\xFAsica", voice: "Voz", sfx: "Efeitos", ambient: "Ambiente" };
  function createTrack(kind, n, role) {
    const t = { id: uid("trk_"), kind, name: `${role ? AUDIO_ROLE_LABEL[role] : TRACK_LABEL[kind]} ${n}`, hidden: false, locked: false, opacity: 100, blend: "normal" };
    if (kind === "audio") {
      t.role = role || "music";
      t.muted = false;
      t.volume = 100;
    }
    return t;
  }
  function defaultCamera() {
    return { transform: { x: 0, y: 0, zoom: 100, rotation: 0, shake: 0 }, keyframes: {}, shakeSpeed: 10 };
  }
  function createScene(n, duration = 4) {
    return { id: uid("scn_"), name: `Cena ${n}`, duration, background: "#0b0d12", clips: [], camera: defaultCamera(), effects: [], transition: { type: "none", duration: 0.5 } };
  }
  function createProject(presetId = "tiktok", fps = 30) {
    const p = FORMAT_PRESETS.find((f) => f.id === presetId) || FORMAT_PRESETS[0];
    return {
      format: "rafa-studio-project",
      version: 2,
      id: uid("prj_"),
      name: "Projeto sem t\xEDtulo",
      settings: { presetId: p.id, width: p.width, height: p.height, fps },
      // Ordem das faixas = ordem de camadas: a primeira fica na frente. Faixas de áudio ficam no fim.
      tracks: [
        createTrack("subtitle", 1),
        createTrack("text", 1),
        createTrack("particles", 1),
        createTrack("image", 1),
        createTrack("video", 1),
        createTrack("audio", 1, "voice"),
        createTrack("audio", 1, "music"),
        createTrack("audio", 1, "sfx"),
        createTrack("audio", 1, "ambient")
      ],
      scenes: [createScene(1)],
      assets: [],
      assetFolders: [],
      characters: [],
      aiHistory: [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      metadata: { app: "Rafa Studio AI", appVersion: APP_VERSION }
    };
  }
  var DEFAULT_TEXT_STYLE = {
    font: "Arial",
    size: 96,
    color: "#ffffff",
    bold: true,
    weight: 700,
    italic: false,
    align: "center",
    letterSpacing: 0,
    strokeColor: "#000000",
    strokeWidth: 0,
    shadow: true,
    shadowColor: "rgba(0,0,0,0.6)",
    shadowBlur: 18,
    lineHeight: 1.15,
    boxColor: null,
    maxWidth: 88,
    gradient: { enabled: false, color2: "#7c5cff", angle: 90 }
  };
  var TEXT_STYLE_PRESETS = [
    { id: "titulo", label: "T\xEDtulo", style: { size: 120, bold: true, weight: 800, strokeWidth: 0, shadow: true, boxColor: null, color: "#ffffff", font: "Arial" } },
    { id: "shorts", label: "Legenda Shorts", style: { size: 84, bold: true, weight: 900, color: "#ffffff", strokeColor: "#000000", strokeWidth: 10, shadow: false, boxColor: null, font: "Impact" } },
    { id: "destaque", label: "Destaque amarelo", style: { size: 90, bold: true, weight: 900, color: "#ffe14d", strokeColor: "#111111", strokeWidth: 8, shadow: true, boxColor: null, font: "Impact" } },
    { id: "caixa", label: "Caixa", style: { size: 64, bold: true, weight: 700, color: "#0b0d12", strokeWidth: 0, shadow: false, boxColor: "#ffffff", font: "Arial" } },
    { id: "sutil", label: "Sutil", style: { size: 52, bold: false, weight: 400, color: "#d7dbe6", strokeWidth: 0, shadow: true, boxColor: null, font: "Georgia", italic: true } },
    { id: "neon", label: "Gradiente neon", style: { size: 110, bold: true, weight: 900, color: "#2ee6d6", strokeWidth: 0, shadow: true, shadowColor: "rgba(124,92,255,0.9)", shadowBlur: 40, font: "Arial", gradient: { enabled: true, color2: "#c25cff", angle: 0 } } }
  ];
  function baseTransform() {
    return { x: 0, y: 0, scale: 100, scaleX: 100, scaleY: 100, rotation: 0, opacity: 100, blur: 0 };
  }
  var NO_CROP = { left: 0, right: 0, top: 0, bottom: 0 };
  function createTextClip(trackId, start, duration, text = "Seu texto aqui", style = {}) {
    return {
      id: uid("clp_"),
      type: "text",
      name: text.slice(0, 24) || "Texto",
      trackId,
      start,
      duration,
      text,
      style: { ...DEFAULT_TEXT_STYLE, ...style, gradient: { ...DEFAULT_TEXT_STYLE.gradient, ...style.gradient || {} } },
      transform: baseTransform(),
      keyframes: {},
      anim: { in: "pop", inDuration: 0.5, out: "fade", outDuration: 0.35 },
      effects: []
    };
  }
  function createImageClip(trackId, asset, start, duration) {
    return {
      id: uid("clp_"),
      type: "image",
      name: asset.name,
      trackId,
      start,
      duration,
      assetId: asset.id,
      fit: "contain",
      crop: { ...NO_CROP },
      transform: baseTransform(),
      keyframes: {},
      anim: { in: "none", inDuration: 0.4, out: "none", outDuration: 0.4 },
      effects: []
    };
  }
  function createVideoClip(trackId, asset, start, duration) {
    return {
      id: uid("clp_"),
      type: "video",
      name: asset.name,
      trackId,
      start,
      duration,
      assetId: asset.id,
      fit: "cover",
      crop: { ...NO_CROP },
      trimIn: 0,
      speed: 1,
      reverse: false,
      volume: 100,
      muted: false,
      transform: baseTransform(),
      keyframes: {},
      anim: { in: "none", inDuration: 0.4, out: "none", outDuration: 0.4 },
      effects: []
    };
  }
  function createAudioClip(trackId, asset, start, duration) {
    return {
      id: uid("clp_"),
      type: "audio",
      name: asset.name,
      trackId,
      start,
      duration,
      assetId: asset.id,
      trimIn: 0,
      volume: 100,
      muted: false,
      fadeIn: 0,
      fadeOut: 0,
      transform: baseTransform(),
      keyframes: {},
      anim: { in: "none", inDuration: 0.4, out: "none", outDuration: 0.4 },
      effects: []
    };
  }
  function createSubtitleClip(trackId, start, duration, text, style = {}, captionStyle = "shorts") {
    return {
      id: uid("clp_"),
      type: "subtitle",
      name: text.slice(0, 24) || "Legenda",
      trackId,
      start,
      duration,
      text,
      words: [],
      style: { ...DEFAULT_TEXT_STYLE, size: 72, maxWidth: 84, ...style, gradient: { ...DEFAULT_TEXT_STYLE.gradient, ...style.gradient || {} } },
      captionStyle,
      captionAnim: "highlight",
      highlightColor: "#ffe14d",
      transform: { ...baseTransform(), y: 0 },
      keyframes: {},
      anim: { in: "none", inDuration: 0.2, out: "none", outDuration: 0.2 },
      effects: []
    };
  }
  function createParticleClip(trackId, start, duration, preset, params) {
    return {
      id: uid("clp_"),
      type: "particles",
      name: "Part\xEDculas",
      trackId,
      start,
      duration,
      preset,
      params,
      transform: baseTransform(),
      keyframes: {},
      anim: { in: "fade", inDuration: 0.4, out: "fade", outDuration: 0.6 },
      effects: []
    };
  }
  function assetKindFromName(name) {
    const ext = name.toLowerCase().split(".").pop() || "";
    const map = {
      png: ["image", "image/png"],
      jpg: ["image", "image/jpeg"],
      jpeg: ["image", "image/jpeg"],
      webp: ["image", "image/webp"],
      svg: ["image", "image/svg+xml"],
      gif: ["image", "image/gif"],
      mp4: ["video", "video/mp4"],
      mov: ["video", "video/quicktime"],
      webm: ["video", "video/webm"],
      m4v: ["video", "video/mp4"],
      avi: ["video", "video/x-msvideo", true],
      mkv: ["video", "video/x-matroska", true],
      mp3: ["audio", "audio/mpeg"],
      wav: ["audio", "audio/wav"],
      ogg: ["audio", "audio/ogg"],
      aac: ["audio", "audio/aac"],
      m4a: ["audio", "audio/mp4"],
      flac: ["audio", "audio/flac"],
      weba: ["audio", "audio/webm"],
      opus: ["audio", "audio/ogg"]
    };
    const m = map[ext];
    return m ? { kind: m[0], mime: m[1], needsConversion: m[2] } : null;
  }
  var ACCEPTED_EXTENSIONS = ".png,.jpg,.jpeg,.webp,.svg,.gif,.mp4,.mov,.webm,.m4v,.avi,.mkv,.mp3,.wav,.ogg,.aac,.m4a,.flac,.weba,.opus,.srt";

  // src/store/store.ts
  var HISTORY_LIMIT = 150;
  var past = [];
  var future = [];
  var lastMergeKey = null;
  var state = {
    project: createProject(),
    projectPath: null,
    assetsDir: "",
    selection: { clipId: null, sceneId: null, assetId: null, cameraSceneId: null, trackId: null, key: null },
    previewQuality: "auto",
    time: 0,
    playing: false,
    dirty: false,
    savedAt: null,
    lastChangeAt: 0,
    panel: "scenes",
    zoom: 60,
    toasts: [],
    modal: null,
    canUndo: false,
    canRedo: false,
    ready: false
  };
  var listeners = /* @__PURE__ */ new Set();
  function getState() {
    return state;
  }
  function setState(patch) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  }
  function subscribe(l) {
    listeners.add(l);
    return () => listeners.delete(l);
  }
  function useStore(sel) {
    return (0, import_react.useSyncExternalStore)(subscribe, () => sel(state), () => sel(state));
  }
  function commit(label, fn, opts = {}) {
    const draft = structuredClone(state.project);
    fn(draft);
    if (!(opts.merge && opts.merge === lastMergeKey)) {
      past.push({ project: state.project, label });
      if (past.length > HISTORY_LIMIT) past.shift();
    }
    lastMergeKey = opts.merge || null;
    future = [];
    setState({ project: draft, dirty: true, lastChangeAt: Date.now(), canUndo: past.length > 0, canRedo: false });
  }
  function endMerge() {
    lastMergeKey = null;
  }
  function undo() {
    const prev = past.pop();
    if (!prev) return null;
    future.push({ project: state.project, label: prev.label });
    lastMergeKey = null;
    setState({ project: prev.project, dirty: true, lastChangeAt: Date.now(), canUndo: past.length > 0, canRedo: true });
    return prev.label;
  }
  function redo() {
    const next = future.pop();
    if (!next) return null;
    past.push({ project: state.project, label: next.label });
    lastMergeKey = null;
    setState({ project: next.project, dirty: true, lastChangeAt: Date.now(), canUndo: true, canRedo: future.length > 0 });
    return next.label;
  }
  function resetHistory() {
    past = [];
    future = [];
    lastMergeKey = null;
    setState({ canUndo: false, canRedo: false });
  }
  var toastId = 1;
  function toast(text, kind = "info", ms = 3500) {
    const t = { id: toastId++, text, kind };
    setState({ toasts: [...state.toasts, t] });
    setTimeout(() => setState({ toasts: state.toasts.filter((x) => x.id !== t.id) }), ms);
  }

  // src/ui/App.tsx
  var import_react12 = __toESM(require_react());

  // src/host/host.ts
  function joinPath(dir, file) {
    const sep = dir.includes("\\") && !dir.includes("/") ? "\\" : "/";
    return dir.replace(/[\\/]+$/, "") + sep + file;
  }
  function electronHost() {
    const n = window.rafaNative;
    const svc = (fn, arg) => n.invoke("service", fn, arg);
    return {
      kind: "electron",
      nativeDialogs: true,
      newWorkspace: () => svc("newWorkspace"),
      importAsset: (assetsDir, name, bytes) => svc("importAsset", { assetsDir, name, bytes: new Uint8Array(bytes) }),
      assetUrl: (assetsDir, file) => "rafa://asset/?p=" + encodeURIComponent(joinPath(assetsDir, file)),
      saveProject: (path, json, assetsDir) => svc("saveProject", { path, json, assetsDir }),
      openProject: (path) => svc("openProject", { path }),
      listProjects: () => svc("listProjects"),
      defaultPaths: () => svc("defaultPaths"),
      pickSavePath: (name) => n.invoke("dialog:saveProject", name),
      pickOpenPath: () => n.invoke("dialog:openProject"),
      pickExportPath: (name) => n.invoke("dialog:export", name),
      writeRecovery: (d) => svc("writeRecovery", d),
      readRecovery: () => svc("readRecovery"),
      clearRecovery: () => svc("clearRecovery"),
      exportBegin: (o) => svc("exportBegin", o),
      exportFrame: (jobId, bytes) => n.invoke("export:frame", jobId, new Uint8Array(bytes)),
      exportEnd: (jobId) => svc("exportEnd", jobId),
      exportCancel: (jobId) => svc("exportCancel", jobId),
      exportAudio: (jobId, wav) => n.invoke("export:audio", jobId, new Uint8Array(wav)),
      exportHistory: () => svc("exportHistory"),
      addExportHistory: (e) => svc("addExportHistory", e),
      clearExportHistory: () => svc("clearExportHistory"),
      convertAsset: (assetsDir, file, kind) => svc("convertAsset", { assetsDir, file, kind }),
      detectSpeech: (assetsDir, file, o) => svc("detectSpeech", { assetsDir, file, ...o || {} }),
      audioEnergy: (assetsDir, file, windowSec) => svc("audioEnergy", { assetsDir, file, windowSec }),
      ttsVoices: () => svc("ttsVoices"),
      ttsSynthesize: (o) => svc("ttsSynthesize", o),
      revealFile: (p) => n.invoke("shell:reveal", p),
      systemInfo: () => n.invoke("system:info"),
      setDirty: (d) => {
        n.invoke("app:setDirty", d);
      }
    };
  }
  function webHost() {
    async function call(fn, arg) {
      const r = await fetch("/api/" + fn, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(arg ?? null) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.statusText);
      return j.result;
    }
    async function raw(fn, q, bytes) {
      const r = await fetch("/api/" + fn + "?" + new URLSearchParams(q), { method: "POST", body: bytes });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.statusText);
      return j.result;
    }
    return {
      kind: "web",
      nativeDialogs: false,
      newWorkspace: () => call("newWorkspace"),
      importAsset: (assetsDir, name, bytes) => raw("importAsset", { assetsDir, name }, bytes),
      assetUrl: (assetsDir, file) => "/asset?p=" + encodeURIComponent(joinPath(assetsDir, file)),
      saveProject: (path, json, assetsDir) => call("saveProject", { path, json, assetsDir }),
      openProject: (path) => call("openProject", { path }),
      listProjects: () => call("listProjects"),
      defaultPaths: () => call("defaultPaths"),
      pickSavePath: async () => null,
      pickOpenPath: async () => null,
      pickExportPath: async () => null,
      writeRecovery: (d) => call("writeRecovery", d),
      readRecovery: () => call("readRecovery"),
      clearRecovery: () => call("clearRecovery"),
      exportBegin: (o) => call("exportBegin", o),
      exportFrame: (jobId, bytes) => raw("exportFrame", { jobId }, bytes),
      exportEnd: (jobId) => call("exportEnd", jobId),
      exportCancel: (jobId) => call("exportCancel", jobId),
      exportAudio: (jobId, wav) => raw("exportAudio", { jobId }, wav),
      exportHistory: () => call("exportHistory"),
      addExportHistory: (e) => call("addExportHistory", e),
      clearExportHistory: () => call("clearExportHistory"),
      convertAsset: (assetsDir, file, kind) => call("convertAsset", { assetsDir, file, kind }),
      detectSpeech: (assetsDir, file, o) => call("detectSpeech", { assetsDir, file, ...o || {} }),
      audioEnergy: (assetsDir, file, windowSec) => call("audioEnergy", { assetsDir, file, windowSec }),
      ttsVoices: () => call("ttsVoices"),
      ttsSynthesize: (o) => call("ttsSynthesize", o),
      revealFile: (p) => call("revealFile", p),
      systemInfo: () => call("systemInfo"),
      setDirty: () => {
      }
    };
  }
  var host = typeof window !== "undefined" && window.rafaNative ? electronHost() : webHost();

  // src/engine/assets.ts
  var cache = /* @__PURE__ */ new Map();
  var listeners2 = /* @__PURE__ */ new Set();
  function onAssetLoaded(l) {
    listeners2.add(l);
    return () => {
      listeners2.delete(l);
    };
  }
  function notifyAssetChange() {
    listeners2.forEach((l) => l());
  }
  function load(url) {
    let e = cache.get(url);
    if (e) return e;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    const entry = { img, ready: false, failed: false, promise: Promise.resolve() };
    entry.promise = new Promise((resolve) => {
      img.onload = () => {
        entry.ready = true;
        resolve();
        listeners2.forEach((l) => l());
      };
      img.onerror = () => {
        entry.failed = true;
        resolve();
        listeners2.forEach((l) => l());
      };
    });
    img.src = url;
    cache.set(url, entry);
    return entry;
  }
  function sized(img) {
    if (!img.naturalWidth || !img.naturalHeight) {
      img.width = 1e3;
      img.height = 1e3;
    } else {
      img.width = img.naturalWidth;
      img.height = img.naturalHeight;
    }
    return img;
  }
  function makeGetter(assets, assetsDir) {
    return (assetId) => {
      const a = assets.find((x) => x.id === assetId);
      if (!a || a.kind !== "image" || !assetsDir) return null;
      const e = load(host.assetUrl(assetsDir, a.file));
      return e.ready ? sized(e.img) : null;
    };
  }
  async function preloadAll(assets, assetsDir) {
    const entries = assets.filter((a) => a.kind === "image").map((a) => load(host.assetUrl(assetsDir, a.file)));
    await Promise.all(entries.map((e) => e.promise));
    const failed = assets.filter((a, i) => a.kind === "image" && entries[i]?.failed).map((a) => a.name);
    return failed;
  }
  function probeMedia(url, kind) {
    return new Promise((resolve) => {
      const done = (v) => resolve(v);
      setTimeout(() => done({}), 8e3);
      if (kind === "image") {
        const e = load(url);
        e.promise.then(() => done(e.ready ? { width: e.img.naturalWidth || 1e3, height: e.img.naturalHeight || 1e3 } : {}));
      } else {
        const el = document.createElement(kind === "video" ? "video" : "audio");
        el.preload = "metadata";
        el.onloadedmetadata = () => done({ duration: el.duration, width: el.videoWidth || void 0, height: el.videoHeight || void 0 });
        el.onerror = () => done({});
        el.src = url;
      }
    });
  }

  // src/model/easing.ts
  var EASINGS = [
    { id: "linear", label: "Linear" },
    { id: "easeIn", label: "Ease In" },
    { id: "easeOut", label: "Ease Out" },
    { id: "easeInOut", label: "Ease In Out" },
    { id: "cubic", label: "Cubic" },
    { id: "back", label: "Back" },
    { id: "elastic", label: "Elastic" },
    { id: "bounce", label: "Bounce" }
  ];
  var c1 = 1.70158;
  var c3 = c1 + 1;
  function backOut(p) {
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }
  function elasticOut(p) {
    if (p === 0 || p === 1) return p;
    return Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
  }
  function bounceOut(p) {
    const n1 = 7.5625, d1 = 2.75;
    if (p < 1 / d1) return n1 * p * p;
    if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
    if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
    return n1 * (p -= 2.625 / d1) * p + 0.984375;
  }
  function ease(kind, p) {
    p = Math.min(1, Math.max(0, p));
    switch (kind) {
      case "linear":
        return p;
      case "easeIn":
        return p * p;
      case "easeOut":
        return 1 - (1 - p) * (1 - p);
      case "easeInOut":
        return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      case "cubic":
        return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      case "back":
        return backOut(p);
      case "elastic":
        return elasticOut(p);
      case "bounce":
        return bounceOut(p);
      default:
        return p;
    }
  }

  // src/animation/props.ts
  var CLIP_PROPS = [
    { id: "x", label: "Posi\xE7\xE3o X", unit: "px", step: 1 },
    { id: "y", label: "Posi\xE7\xE3o Y", unit: "px", step: 1 },
    { id: "scale", label: "Escala", unit: "%", step: 1, min: 0 },
    { id: "scaleX", label: "Escala X", unit: "%", step: 1 },
    { id: "scaleY", label: "Escala Y", unit: "%", step: 1 },
    { id: "rotation", label: "Rota\xE7\xE3o", unit: "\xB0", step: 1 },
    { id: "opacity", label: "Opacidade", unit: "%", step: 1, min: 0, max: 100 },
    { id: "blur", label: "Desfoque", unit: "px", step: 0.5, min: 0, max: 200, precision: 1 }
  ];
  var CAMERA_PROPS = [
    { id: "x", label: "C\xE2mera X", unit: "px", step: 1 },
    { id: "y", label: "C\xE2mera Y", unit: "px", step: 1 },
    { id: "zoom", label: "Zoom", unit: "%", step: 1, min: 5, max: 2e3 },
    { id: "rotation", label: "Rota\xE7\xE3o", unit: "\xB0", step: 0.5, precision: 1 },
    { id: "shake", label: "Tremor", unit: "px", step: 1, min: 0, max: 400 }
  ];
  var TEXT_PROPS = [
    { id: "text.size", label: "Tamanho", unit: "px", step: 1, min: 4, max: 800 },
    { id: "text.letterSpacing", label: "Espa\xE7amento", unit: "px", step: 0.5, min: -50, max: 200, precision: 1 }
  ];
  function round3(n) {
    return Math.round(n * 1e3) / 1e3;
  }
  function getBase(obj, path) {
    if (path.startsWith("fx.")) {
      const [, id, key] = path.split(".");
      const fx = obj.effects?.find((e) => e.id === id);
      const v = fx?.params[key];
      return typeof v === "number" ? v : 0;
    }
    if (path.startsWith("text.")) {
      const v = obj.style?.[path.slice(5)];
      return typeof v === "number" ? v : 0;
    }
    if (path === "volume") return obj.volume ?? 100;
    return obj.transform?.[path] ?? 0;
  }
  function setBase(obj, path, value) {
    if (path.startsWith("fx.")) {
      const [, id, key] = path.split(".");
      const fx = obj.effects?.find((e) => e.id === id);
      if (fx) fx.params[key] = value;
    } else if (path.startsWith("text.")) {
      if (obj.style) obj.style[path.slice(5)] = value;
    } else if (path === "volume") obj.volume = value;
    else if (obj.transform) obj.transform[path] = value;
  }
  function sortedKeys(obj, path) {
    return [...obj.keyframes[path] || []].sort((a, b) => a.t - b.t);
  }
  function isAnimated(obj, path) {
    return !!obj.keyframes[path]?.length;
  }
  function valueAt(obj, path, lt) {
    const keys = obj.keyframes[path];
    if (!keys || !keys.length) return getBase(obj, path);
    const ks = keys.length > 1 ? sortedKeys(obj, path) : keys;
    if (lt <= ks[0].t) return ks[0].value;
    const last = ks[ks.length - 1];
    if (lt >= last.t) return last.value;
    for (let i = 0; i < ks.length - 1; i++) {
      const a = ks[i], b = ks[i + 1];
      if (lt >= a.t && lt <= b.t) {
        const span = b.t - a.t;
        const p = span <= 0 ? 1 : (lt - a.t) / span;
        return a.value + (b.value - a.value) * ease(a.easing, p);
      }
    }
    return last.value;
  }
  function keyAt(obj, path, lt, fps) {
    const tol = 0.5 / fps;
    return (obj.keyframes[path] || []).find((k) => Math.abs(k.t - lt) <= tol);
  }
  function clampT(obj, lt) {
    return Math.min(obj.duration ?? Infinity, Math.max(0, lt));
  }
  function setPropAt(obj, path, lt, value, fps) {
    const keys = obj.keyframes[path];
    if (keys && keys.length) {
      const k = keyAt(obj, path, lt, fps);
      if (k) k.value = value;
      else keys.push({ id: uid("kf_"), t: round3(clampT(obj, lt)), value, easing: "easeInOut" });
      keys.sort((a, b) => a.t - b.t);
    } else setBase(obj, path, value);
  }
  function addKeyframe(obj, path, lt, value, easing = "easeInOut") {
    const v = value ?? valueAt(obj, path, lt);
    const keys = obj.keyframes[path] || (obj.keyframes[path] = []);
    const t = round3(clampT(obj, lt));
    const existing = keys.find((k2) => Math.abs(k2.t - t) < 1e-4);
    if (existing) {
      existing.value = v;
      existing.easing = easing;
      return existing;
    }
    const k = { id: uid("kf_"), t, value: v, easing };
    keys.push(k);
    keys.sort((a, b) => a.t - b.t);
    return k;
  }
  function removeKeyframe(obj, path, id) {
    const keys = obj.keyframes[path] || [];
    const k = keys.find((x) => x.id === id);
    const left = keys.filter((x) => x.id !== id);
    if (left.length) obj.keyframes[path] = left;
    else {
      delete obj.keyframes[path];
      if (k) setBase(obj, path, k.value);
    }
  }
  function toggleKeyframe(obj, path, lt, fps) {
    const existing = keyAt(obj, path, lt, fps);
    if (existing) {
      removeKeyframe(obj, path, existing.id);
      return "removed";
    }
    addKeyframe(obj, path, lt);
    return "added";
  }
  function allKeyTimes(obj) {
    const set = /* @__PURE__ */ new Set();
    for (const arr of Object.values(obj.keyframes)) for (const k of arr || []) set.add(round3(k.t));
    return [...set].sort((a, b) => a - b);
  }
  function moveKeyframesAt(obj, from, to, fps) {
    const tol = 0.5 / fps;
    const t = round3(clampT(obj, to));
    for (const [path, arr] of Object.entries(obj.keyframes)) {
      const moving = arr.filter((k) => Math.abs(k.t - from) <= tol);
      if (!moving.length) continue;
      obj.keyframes[path] = arr.filter((k) => moving.includes(k) || Math.abs(k.t - t) > tol);
      for (const k of moving) k.t = t;
      obj.keyframes[path].sort((a, b) => a.t - b.t);
    }
  }
  function copyKeysAt(obj, t, fps) {
    const tol = 0.5 / fps;
    const out = [];
    for (const [path, arr] of Object.entries(obj.keyframes)) {
      for (const k of arr) if (Math.abs(k.t - t) <= tol) out.push({ path, value: k.value, easing: k.easing, dt: 0 });
    }
    return out;
  }
  function pasteKeys(obj, keys, t) {
    let n = 0;
    for (const c of keys) {
      if (c.path.startsWith("fx.") && !obj.effects?.find((e) => e.id === c.path.split(".")[1])) continue;
      if (c.path.startsWith("text.") && !obj.style) continue;
      addKeyframe(obj, c.path, t + c.dt, c.value, c.easing);
      n++;
    }
    return n;
  }
  function pruneKeyframes(obj) {
    for (const path of Object.keys(obj.keyframes)) {
      if (path.startsWith("fx.") && !obj.effects?.find((e) => e.id === path.split(".")[1])) delete obj.keyframes[path];
      else if (!obj.keyframes[path]?.length) delete obj.keyframes[path];
    }
  }
  function propLabel(path, effects) {
    const all = [...CLIP_PROPS, ...TEXT_PROPS];
    const d = all.find((p) => p.id === path);
    if (d) return d.label;
    if (path === "volume") return "Volume";
    if (path === "zoom") return "Zoom";
    if (path === "shake") return "Tremor";
    if (path.startsWith("fx.")) {
      const [, id, key] = path.split(".");
      const fx = effects?.find((e) => e.id === id);
      return `${fx ? fx.type : "efeito"} \xB7 ${key}`;
    }
    return path;
  }

  // src/model/project.ts
  var MIN_CLIP = 0.1;
  function sceneStarts(p) {
    const out = [];
    let acc = 0;
    for (const s of p.scenes) {
      out.push(acc);
      acc += s.duration;
    }
    return out;
  }
  function totalDuration(p) {
    return p.scenes.reduce((a, s) => a + s.duration, 0);
  }
  function totalFrames(p) {
    return Math.max(1, Math.round(totalDuration(p) * p.settings.fps));
  }
  function sceneAt(p, t) {
    const starts = sceneStarts(p);
    for (let i = p.scenes.length - 1; i >= 0; i--) {
      if (t >= starts[i] - 1e-9) return { scene: p.scenes[i], index: i, start: starts[i] };
    }
    return { scene: p.scenes[0], index: 0, start: 0 };
  }
  function findClip(p, clipId) {
    if (!clipId) return null;
    const starts = sceneStarts(p);
    for (let i = 0; i < p.scenes.length; i++) {
      const idx = p.scenes[i].clips.findIndex((c) => c.id === clipId);
      if (idx >= 0) return { scene: p.scenes[i], sceneIndex: i, sceneStart: starts[i], clip: p.scenes[i].clips[idx], clipIndex: idx };
    }
    return null;
  }
  function clipLimit(p, sceneIndex, clip) {
    const scene = p.scenes[sceneIndex];
    if (clip.type !== "audio") return scene.duration;
    return totalDuration(p) - sceneStarts(p)[sceneIndex];
  }
  function trackAccepts(track, clip) {
    return track.kind === clip.type;
  }
  function cloneClip(clip) {
    const c = JSON.parse(JSON.stringify(clip));
    c.id = uid("clp_");
    const remap = {};
    for (const fx of c.effects || []) {
      const n = uid("fx_");
      remap[fx.id] = n;
      fx.id = n;
    }
    const kf = {};
    for (const [path, arr] of Object.entries(c.keyframes)) {
      let np = path;
      if (path.startsWith("fx.")) {
        const [, id, key] = path.split(".");
        np = `fx.${remap[id] || id}.${key}`;
      }
      kf[np] = arr.map((k) => ({ ...k, id: uid("kf_") }));
    }
    c.keyframes = kf;
    return c;
  }
  function duplicateClip(p, clipId) {
    const f = findClip(p, clipId);
    if (!f) return null;
    const c = cloneClip(f.clip);
    const after = f.clip.start + f.clip.duration;
    c.start = round3(Math.max(0, Math.min(after, clipLimit(p, f.sceneIndex, f.clip) - c.duration)));
    c.name = f.clip.name + " (c\xF3pia)";
    f.scene.clips.splice(f.clipIndex + 1, 0, c);
    return c.id;
  }
  function deleteClip(p, clipId) {
    const f = findClip(p, clipId);
    if (!f) return false;
    f.scene.clips.splice(f.clipIndex, 1);
    return true;
  }
  function splitClip(p, clipId, globalT) {
    const f = findClip(p, clipId);
    if (!f) return null;
    const { clip, scene } = f;
    const lt = round3(globalT - f.sceneStart - clip.start);
    if (lt < MIN_CLIP || clip.duration - lt < MIN_CLIP) return null;
    const b = cloneClip(clip);
    const fxMap = {};
    clip.effects.forEach((fx, i) => {
      fxMap[fx.id] = b.effects[i].id;
    });
    b.keyframes = {};
    for (const path of Object.keys(clip.keyframes)) {
      const v = valueAt(clip, path, lt);
      const keys = sortedKeys(clip, path);
      const easing = (keys.filter((k) => k.t <= lt).pop() || keys[0]).easing;
      const aKeys = keys.filter((k) => k.t < lt - 1e-6);
      aKeys.push({ id: uid("kf_"), t: lt, value: v, easing });
      const bKeys = keys.filter((k) => k.t > lt + 1e-6).map((k) => ({ ...k, id: uid("kf_"), t: round3(k.t - lt) }));
      bKeys.unshift({ id: uid("kf_"), t: 0, value: v, easing });
      clip.keyframes[path] = aKeys;
      let bp = path;
      if (path.startsWith("fx.")) {
        const [, id, key] = path.split(".");
        bp = `fx.${fxMap[id] || id}.${key}`;
      }
      b.keyframes[bp] = bKeys;
    }
    b.start = round3(clip.start + lt);
    b.duration = round3(clip.duration - lt);
    clip.duration = lt;
    b.anim = { ...b.anim, in: "none" };
    clip.anim = { ...clip.anim, out: "none" };
    if ((b.type === "video" || b.type === "audio") && (clip.type === "video" || clip.type === "audio")) {
      const speed = b.type === "video" ? b.speed : 1;
      if (b.type === "video" && b.reverse) {
        clip.trimIn = round3(clip.trimIn + b.duration * speed);
      } else b.trimIn = round3(clip.trimIn + lt * speed);
      if (b.type === "audio" && clip.type === "audio") {
        b.fadeIn = 0;
        clip.fadeOut = 0;
      }
    }
    if (b.type === "subtitle" && clip.type === "subtitle") {
      b.words = clip.words.filter((w) => w.start >= lt - 1e-6).map((w) => ({ ...w, start: round3(w.start - lt), end: round3(w.end - lt) }));
      clip.words = clip.words.filter((w) => w.start < lt - 1e-6).map((w) => ({ ...w, end: Math.min(w.end, lt) }));
      b.text = b.words.map((w) => w.text).join(" ") || b.text;
      clip.text = clip.words.map((w) => w.text).join(" ") || clip.text;
    }
    scene.clips.splice(f.clipIndex + 1, 0, b);
    return b.id;
  }
  function moveClip(p, clipId, globalStart, trackId) {
    const f = findClip(p, clipId);
    if (!f) return;
    const target = sceneAt(p, Math.max(0, globalStart + 1e-6));
    let local = globalStart - target.start;
    const clip = f.clip;
    if (target.scene !== f.scene) {
      f.scene.clips.splice(f.clipIndex, 1);
      target.scene.clips.push(clip);
    }
    const limit = clipLimit(p, target.index, clip);
    if (clip.duration > limit) clip.duration = round3(limit);
    local = Math.min(Math.max(0, local), limit - clip.duration);
    clip.start = round3(local);
    if (trackId) {
      const tr = p.tracks.find((t) => t.id === trackId);
      if (tr && trackAccepts(tr, clip) && !tr.locked) clip.trackId = trackId;
    }
  }
  function trimClip(p, clipId, edge, globalT) {
    const f = findClip(p, clipId);
    if (!f) return;
    const c = f.clip;
    const lt = globalT - f.sceneStart;
    if (edge === "end") {
      let end = Math.min(clipLimit(p, f.sceneIndex, c), Math.max(c.start + MIN_CLIP, lt));
      const srcDur = c.type === "video" || c.type === "audio" ? p.assets.find((a) => a.id === c.assetId)?.duration : void 0;
      if (srcDur && c.type === "audio") end = Math.min(end, c.start + Math.max(MIN_CLIP, srcDur - c.trimIn));
      if (srcDur && c.type === "video" && !c.reverse) end = Math.min(end, c.start + Math.max(MIN_CLIP, (srcDur - c.trimIn) / c.speed));
      c.duration = round3(end - c.start);
    } else {
      const end = c.start + c.duration;
      let ns = Math.max(0, Math.min(end - MIN_CLIP, lt));
      if (c.type === "video" || c.type === "audio") {
        const speed = c.type === "video" ? c.speed : 1;
        ns = Math.max(ns, c.start - c.trimIn / speed);
      }
      const delta = ns - c.start;
      for (const arr of Object.values(c.keyframes)) for (const k of arr || []) k.t = round3(k.t - delta);
      if (c.type === "subtitle") for (const w of c.words) {
        w.start = round3(w.start - delta);
        w.end = round3(w.end - delta);
      }
      if (c.type === "video" || c.type === "audio") c.trimIn = round3(Math.max(0, c.trimIn + delta * (c.type === "video" ? c.speed : 1)));
      c.start = round3(ns);
      c.duration = round3(end - ns);
    }
  }
  function addScene(p, afterIndex) {
    const s = createScene(p.scenes.length + 1);
    p.scenes.splice(afterIndex + 1, 0, s);
    return s;
  }
  function duplicateScene(p, sceneId) {
    const i = p.scenes.findIndex((s2) => s2.id === sceneId);
    if (i < 0) return null;
    const s = JSON.parse(JSON.stringify(p.scenes[i]));
    s.id = uid("scn_");
    s.name = p.scenes[i].name + " (c\xF3pia)";
    s.clips = p.scenes[i].clips.map(cloneClip);
    const remap = {};
    for (const fx of s.effects) {
      const n = uid("fx_");
      remap[fx.id] = n;
      fx.id = n;
    }
    for (const path of Object.keys(s.camera.keyframes)) {
      if (path.startsWith("fx.")) {
        const [, id, key] = path.split(".");
        s.camera.keyframes[`fx.${remap[id]}.${key}`] = s.camera.keyframes[path];
        delete s.camera.keyframes[path];
      }
    }
    p.scenes.splice(i + 1, 0, s);
    return s;
  }
  function deleteScene(p, sceneId) {
    if (p.scenes.length <= 1) return false;
    const i = p.scenes.findIndex((s) => s.id === sceneId);
    if (i < 0) return false;
    p.scenes.splice(i, 1);
    if (p.scenes[0]) p.scenes[0].transition = { ...p.scenes[0].transition, type: "none" };
    return true;
  }
  function moveScene(p, from, to) {
    if (to < 0 || to >= p.scenes.length || from === to) return;
    const [s] = p.scenes.splice(from, 1);
    p.scenes.splice(to, 0, s);
  }
  function setSceneDuration(scene, d) {
    scene.duration = round3(Math.max(0.5, Math.min(600, d)));
    scene.camera.keyframes = Object.fromEntries(Object.entries(scene.camera.keyframes).map(([k, arr]) => [k, arr.filter((x) => x.t <= scene.duration + 1e-6)]).filter(([, arr]) => arr.length));
    for (const c of scene.clips) {
      if (c.type === "audio") continue;
      if (c.start > scene.duration - MIN_CLIP) c.start = round3(Math.max(0, scene.duration - Math.min(c.duration, scene.duration)));
      if (c.start + c.duration > scene.duration) c.duration = round3(Math.max(MIN_CLIP, scene.duration - c.start));
    }
  }
  function cameraOf(scene) {
    return { keyframes: scene.camera.keyframes, transform: scene.camera.transform, effects: scene.effects, duration: scene.duration };
  }
  function normalizeProject(raw) {
    if (!raw || raw.format !== "rafa-studio-project") throw new Error("Arquivo inv\xE1lido: n\xE3o \xE9 um projeto Rafa Studio.");
    if (raw.version > 2) throw new Error(`Este projeto foi criado por uma vers\xE3o mais nova do Rafa Studio (formato v${raw.version}).`);
    const p = raw;
    p.version = 2;
    p.tracks ||= [];
    p.assets ||= [];
    p.assetFolders ||= [];
    p.characters ||= [];
    p.aiHistory ||= [];
    p.metadata = { ...p.metadata || {}, app: "Rafa Studio AI", appVersion: APP_VERSION };
    for (const t of p.tracks) {
      t.opacity ??= 100;
      t.blend ||= "normal";
      if (t.kind === "audio") {
        t.role ||= "music";
        t.volume ??= 100;
        t.muted ??= false;
      }
    }
    if (!p.tracks.some((t) => t.kind === "particles")) {
      const idx = Math.max(0, p.tracks.findIndex((t) => t.kind === "image"));
      p.tracks.splice(idx, 0, createTrack("particles", 1));
    }
    p.scenes = (p.scenes || []).length ? p.scenes : [createScene(1)];
    for (const s of p.scenes) {
      s.clips ||= [];
      s.camera ||= defaultCamera();
      s.camera.keyframes ||= {};
      s.camera.shakeSpeed ??= 10;
      s.effects ||= [];
      s.transition ||= { type: "none", duration: 0.5 };
      for (const c of s.clips) {
        c.keyframes ||= {};
        c.effects ||= [];
        c.anim ||= { in: "none", inDuration: 0.4, out: "none", outDuration: 0.4 };
        c.transform = { ...baseTransform(), ...c.transform || {} };
        if (c.type === "image" || c.type === "video") c.crop ||= { ...NO_CROP };
        if (c.type === "text" || c.type === "subtitle") {
          c.style = { ...DEFAULT_TEXT_STYLE, ...c.style, gradient: { ...DEFAULT_TEXT_STYLE.gradient, ...c.style?.gradient || {} } };
          if (c.style.weight == null) c.style.weight = c.style.bold ? 700 : 400;
        }
        if (!p.tracks.find((t) => t.id === c.trackId && t.kind === c.type)) {
          let tr = p.tracks.find((t) => t.kind === c.type);
          if (!tr) {
            tr = createTrack(c.type, 1);
            p.tracks.push(tr);
          }
          c.trackId = tr.id;
        }
      }
    }
    return p;
  }

  // src/camera/camera.ts
  function smoothNoise(t, seed) {
    return Math.sin(t * 1 + seed) * 0.5 + Math.sin(t * 2.3 + seed * 1.7) * 0.3 + Math.sin(t * 5.1 + seed * 0.3) * 0.2;
  }
  function resolveCamera(scene, lt) {
    const cam = cameraOf(scene);
    const shake = valueAt(cam, "shake", lt);
    const f = scene.camera.shakeSpeed || 10;
    return {
      x: valueAt(cam, "x", lt),
      y: valueAt(cam, "y", lt),
      zoom: Math.max(0.05, valueAt(cam, "zoom", lt) / 100),
      rotation: valueAt(cam, "rotation", lt),
      shakeX: shake ? smoothNoise(lt * f, 1.3) * shake : 0,
      shakeY: shake ? smoothNoise(lt * f, 7.9) * shake : 0,
      shakeRot: shake ? smoothNoise(lt * f, 4.2) * shake * 0.02 : 0
    };
  }
  function applyCamera(ctx2, cam, W, H) {
    ctx2.translate(W / 2, H / 2);
    ctx2.rotate(-(cam.rotation + cam.shakeRot) * Math.PI / 180);
    ctx2.scale(cam.zoom, cam.zoom);
    ctx2.translate(-W / 2 - cam.x - cam.shakeX, -H / 2 - cam.y - cam.shakeY);
  }
  var CAMERA_PRESETS = [
    { id: "pan", label: "Pan", hint: "Desliza da esquerda para a direita" },
    { id: "zoomIn", label: "Zoom In", hint: "Aproxima suavemente" },
    { id: "zoomOut", label: "Zoom Out", hint: "Afasta suavemente" },
    { id: "dolly", label: "Dolly", hint: "Avan\xE7a com leve subida" },
    { id: "shake", label: "Shake", hint: "Tremor constante (impacto, terremoto)" },
    { id: "rotate", label: "Rotate", hint: "Gira levemente com zoom" },
    { id: "cinematic", label: "Cinematic", hint: "Movimento lento, deriva e zoom" },
    { id: "reveal", label: "Revelar", hint: "Come\xE7a bem perto do foco e se afasta" }
  ];
  function applyCameraPreset(p, scene, preset, focus, intensity = 1) {
    const cam = cameraOf(scene);
    const D = scene.duration;
    const W = p.settings.width;
    scene.camera.keyframes = {};
    cam.keyframes = scene.camera.keyframes;
    Object.assign(scene.camera.transform, { x: 0, y: 0, zoom: 100, rotation: 0, shake: 0 });
    const k = (path, t, v, e = "easeInOut") => addKeyframe(cam, path, t, v, e);
    const fx = focus?.x ?? 0, fy = focus?.y ?? 0;
    switch (preset) {
      case "pan":
        k("x", 0, -W * 0.18 * intensity);
        k("x", D, W * 0.18 * intensity);
        scene.camera.transform.zoom = 100 + 25 * intensity;
        break;
      case "zoomIn":
        k("zoom", 0, 100);
        k("zoom", D, 100 + 35 * intensity);
        if (focus) {
          k("x", 0, 0);
          k("x", D, fx);
          k("y", 0, 0);
          k("y", D, fy);
        }
        break;
      case "zoomOut":
        k("zoom", 0, 100 + 45 * intensity);
        k("zoom", D, 100);
        if (focus) {
          k("x", 0, fx);
          k("x", D, 0);
          k("y", 0, fy);
          k("y", D, 0);
        }
        break;
      case "dolly":
        k("zoom", 0, 100, "cubic");
        k("zoom", D, 100 + 22 * intensity, "cubic");
        k("y", 0, 40 * intensity);
        k("y", D, -40 * intensity);
        break;
      case "shake":
        scene.camera.transform.shake = 18 * intensity;
        scene.camera.transform.zoom = 106;
        scene.camera.shakeSpeed = 14;
        break;
      case "rotate":
        k("rotation", 0, -4 * intensity);
        k("rotation", D, 4 * intensity);
        scene.camera.transform.zoom = 112;
        break;
      case "cinematic":
        k("zoom", 0, 106, "easeInOut");
        k("zoom", D, 106 + 14 * intensity, "easeInOut");
        k("x", 0, -30 * intensity);
        k("x", D, 30 * intensity);
        k("rotation", 0, -0.8 * intensity);
        k("rotation", D, 0.8 * intensity);
        scene.camera.transform.shake = 2;
        scene.camera.shakeSpeed = 1.5;
        break;
      case "reveal":
        k("zoom", 0, 100 + 400 * intensity, "easeInOut");
        k("zoom", D * 0.85, 100, "easeInOut");
        k("x", 0, fx);
        k("x", D * 0.85, 0);
        k("y", 0, fy);
        k("y", D * 0.85, 0);
        break;
    }
  }

  // src/effects/registry.ts
  var EFFECTS = [
    { type: "blur", label: "Desfoque", pipeline: "filter", params: [{ key: "amount", label: "Intensidade", kind: "number", default: 8, min: 0, max: 200, unit: "px" }] },
    { type: "brightness", label: "Brilho", pipeline: "filter", params: [{ key: "amount", label: "Brilho", kind: "number", default: 120, min: 0, max: 300, unit: "%" }] },
    { type: "contrast", label: "Contraste", pipeline: "filter", params: [{ key: "amount", label: "Contraste", kind: "number", default: 125, min: 0, max: 300, unit: "%" }] },
    { type: "saturation", label: "Satura\xE7\xE3o", pipeline: "filter", params: [{ key: "amount", label: "Satura\xE7\xE3o", kind: "number", default: 140, min: 0, max: 400, unit: "%" }] },
    {
      type: "shadow",
      label: "Sombra",
      pipeline: "filter",
      params: [
        { key: "x", label: "Desloc. X", kind: "number", default: 0, min: -200, max: 200, unit: "px" },
        { key: "y", label: "Desloc. Y", kind: "number", default: 18, min: -200, max: 200, unit: "px" },
        { key: "blur", label: "Suavidade", kind: "number", default: 30, min: 0, max: 200, unit: "px" },
        { key: "opacity", label: "Opacidade", kind: "number", default: 60, min: 0, max: 100, unit: "%" },
        { key: "color", label: "Cor", kind: "color", default: "#000000" }
      ]
    },
    {
      type: "glow",
      label: "Glow / Bloom",
      pipeline: "layer",
      params: [
        { key: "radius", label: "Raio", kind: "number", default: 24, min: 0, max: 200, unit: "px" },
        { key: "intensity", label: "Intensidade", kind: "number", default: 80, min: 0, max: 300, unit: "%" },
        { key: "color", label: "Cor", kind: "color", default: "#ffffff" }
      ]
    },
    {
      type: "rgbSplit",
      label: "RGB Split",
      pipeline: "layer",
      params: [
        { key: "amount", label: "Dist\xE2ncia", kind: "number", default: 10, min: 0, max: 120, unit: "px" },
        { key: "angle", label: "\xC2ngulo", kind: "number", default: 0, min: -180, max: 180, unit: "\xB0" }
      ]
    },
    {
      type: "glitch",
      label: "Glitch",
      pipeline: "layer",
      params: [
        { key: "intensity", label: "Intensidade", kind: "number", default: 50, min: 0, max: 100, unit: "%" },
        { key: "speed", label: "Velocidade", kind: "number", default: 12, min: 1, max: 60, unit: "Hz" }
      ]
    },
    {
      type: "shake",
      label: "Tremor",
      pipeline: "filter",
      params: [
        { key: "amount", label: "Amplitude", kind: "number", default: 12, min: 0, max: 200, unit: "px" },
        { key: "speed", label: "Velocidade", kind: "number", default: 14, min: 1, max: 60, unit: "Hz" }
      ]
    },
    {
      type: "vignette",
      label: "Vinheta",
      pipeline: "post",
      params: [
        { key: "intensity", label: "Intensidade", kind: "number", default: 60, min: 0, max: 100, unit: "%" },
        { key: "size", label: "Tamanho", kind: "number", default: 55, min: 10, max: 100, unit: "%" }
      ]
    },
    {
      type: "noise",
      label: "Ru\xEDdo / Gr\xE3o",
      pipeline: "post",
      params: [
        { key: "amount", label: "Quantidade", kind: "number", default: 20, min: 0, max: 100, unit: "%" }
      ]
    }
  ];
  function effectDef(type) {
    return EFFECTS.find((e) => e.type === type);
  }
  function createEffect(type) {
    const def = effectDef(type);
    const params = {};
    for (const p of def.params) params[p.key] = p.default;
    return { id: uid("fx_"), type, enabled: true, params };
  }

  // src/engine/canvas.ts
  function makeCanvas(w, h) {
    w = Math.max(1, Math.ceil(w));
    h = Math.max(1, Math.ceil(h));
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  function ctx2d(c) {
    return c.getContext("2d");
  }
  var LayerPool = class {
    free = [];
    w = 0;
    h = 0;
    acquire(w, h) {
      w = Math.ceil(w);
      h = Math.ceil(h);
      if (w !== this.w || h !== this.h) {
        this.free = [];
        this.w = w;
        this.h = h;
      }
      const c = this.free.pop() || makeCanvas(w, h);
      const x = ctx2d(c);
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1;
      x.globalCompositeOperation = "source-over";
      x.filter = "none";
      x.clearRect(0, 0, w, h);
      return c;
    }
    release(c) {
      if (c.width === this.w && c.height === this.h && this.free.length < 8) this.free.push(c);
    }
  };
  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return [255, 255, 255];
    const n = parseInt(m[1], 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }

  // src/effects/apply.ts
  function activeEffects(effects) {
    return (effects || []).filter((e) => e.enabled && effectDef(e.type));
  }
  function needsLayer(effects) {
    return effects.some((e) => {
      const p = effectDef(e.type).pipeline;
      return p === "layer" || p === "post";
    });
  }
  function filterString(effects, val, k, extraBlur = 0) {
    const parts = [];
    let blur = extraBlur;
    for (const fx of effects) {
      switch (fx.type) {
        case "blur":
          blur += val(fx, "amount");
          break;
        case "brightness":
          parts.push(`brightness(${val(fx, "amount")}%)`);
          break;
        case "contrast":
          parts.push(`contrast(${val(fx, "amount")}%)`);
          break;
        case "saturation":
          parts.push(`saturate(${val(fx, "amount")}%)`);
          break;
        case "shadow": {
          const c = String(fx.params.color || "#000000");
          const a = Math.max(0, Math.min(1, val(fx, "opacity") / 100));
          const r = parseInt(c.slice(1, 3), 16) || 0, g = parseInt(c.slice(3, 5), 16) || 0, b = parseInt(c.slice(5, 7), 16) || 0;
          parts.push(`drop-shadow(${val(fx, "x") * k}px ${val(fx, "y") * k}px ${val(fx, "blur") * k}px rgba(${r},${g},${b},${a}))`);
          break;
        }
      }
    }
    if (blur > 0.01) parts.unshift(`blur(${blur * k}px)`);
    return parts.length ? parts.join(" ") : "none";
  }
  function shakeOffset(effects, val, t) {
    let x = 0, y = 0;
    for (const fx of effects) {
      if (fx.type !== "shake") continue;
      const a = val(fx, "amount"), f = val(fx, "speed");
      x += smoothNoise(t * f, 2.1) * a;
      y += smoothNoise(t * f, 5.7) * a;
    }
    return { x, y };
  }
  function rand(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function rgbSplit(pool, src, dst, dx, dy) {
    const w = src.width, h = src.height;
    const colors = ["#ff0000", "#00ff00", "#0000ff"];
    const offs = [[-dx, -dy], [0, 0], [dx, dy]];
    dst.save();
    dst.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 3; i++) {
      const ch = pool.acquire(w, h);
      const c = ctx2d(ch);
      c.drawImage(src, 0, 0);
      c.globalCompositeOperation = "multiply";
      c.fillStyle = colors[i];
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "destination-in";
      c.drawImage(src, 0, 0);
      dst.globalCompositeOperation = "lighter";
      dst.drawImage(ch, offs[i][0], offs[i][1]);
      pool.release(ch);
    }
    dst.restore();
  }
  var noiseTiles = [];
  function noiseTile(i) {
    if (!noiseTiles[i]) {
      const c = makeCanvas(256, 256);
      const x = ctx2d(c);
      const img = x.createImageData(256, 256);
      let s = (i + 1) * 9301;
      for (let p = 0; p < img.data.length; p += 4) {
        s = s * 1103515245 + 12345 & 2147483647;
        const v = s >> 16 & 255;
        img.data[p] = img.data[p + 1] = img.data[p + 2] = v;
        img.data[p + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      noiseTiles[i] = c;
    }
    return noiseTiles[i];
  }
  function applyLayerEffects(pool, layer, effects, val, t, k, clipOnly, frameIndex) {
    let cur = layer;
    const w = layer.width, h = layer.height;
    for (const fx of effects) {
      const pipe = effectDef(fx.type).pipeline;
      if (pipe === "filter") continue;
      if (fx.type === "glow") {
        const out = pool.acquire(w, h);
        const o = ctx2d(out);
        const color = String(fx.params.color || "#ffffff").toLowerCase();
        let glowSrc = cur;
        let tinted = null;
        if (color !== "#ffffff") {
          tinted = pool.acquire(w, h);
          const tc = ctx2d(tinted);
          tc.drawImage(cur, 0, 0);
          tc.globalCompositeOperation = "source-in";
          tc.fillStyle = color;
          tc.fillRect(0, 0, w, h);
          glowSrc = tinted;
        }
        o.drawImage(cur, 0, 0);
        o.globalCompositeOperation = "lighter";
        o.filter = `blur(${Math.max(0, val(fx, "radius")) * k}px)`;
        const inten = Math.max(0, val(fx, "intensity")) / 100;
        for (let a = inten; a > 0; a -= 1) {
          o.globalAlpha = Math.min(1, a);
          o.drawImage(glowSrc, 0, 0);
        }
        o.filter = "none";
        o.globalAlpha = 1;
        o.globalCompositeOperation = "source-over";
        if (tinted) pool.release(tinted);
        if (cur !== layer) pool.release(cur);
        cur = out;
      } else if (fx.type === "rgbSplit") {
        const out = pool.acquire(w, h);
        const amt = val(fx, "amount") * k, ang = val(fx, "angle") * Math.PI / 180;
        rgbSplit(pool, cur, ctx2d(out), Math.cos(ang) * amt, Math.sin(ang) * amt);
        if (cur !== layer) pool.release(cur);
        cur = out;
      } else if (fx.type === "glitch") {
        const inten = Math.max(0, Math.min(100, val(fx, "intensity"))) / 100;
        const step = Math.floor(t * Math.max(1, val(fx, "speed")));
        const active = rand(step * 3.1) < 0.35 + inten * 0.6;
        if (!active || inten <= 0) continue;
        const sliced = pool.acquire(w, h);
        const s = ctx2d(sliced);
        s.drawImage(cur, 0, 0);
        const n = 3 + Math.floor(inten * 9);
        for (let i = 0; i < n; i++) {
          const y = rand(step * 13 + i) * h;
          const sh = Math.max(2, rand(step * 7 + i * 3) * h * 0.08 * (0.5 + inten));
          const off = (rand(step * 5 + i * 11) - 0.5) * w * 0.12 * inten;
          s.clearRect(0, y, w, sh);
          s.drawImage(cur, 0, y, w, sh, off, y, w, sh);
        }
        const out = pool.acquire(w, h);
        const amt = (4 + rand(step * 17) * 18) * inten * k * 2;
        rgbSplit(pool, sliced, ctx2d(out), amt, 0);
        pool.release(sliced);
        if (cur !== layer) pool.release(cur);
        cur = out;
      } else if (fx.type === "vignette" || fx.type === "noise") {
        if (cur === layer) {
          const copy = pool.acquire(w, h);
          ctx2d(copy).drawImage(layer, 0, 0);
          cur = copy;
        }
        postEffect(ctx2d(cur), fx, val, w, h, clipOnly, frameIndex);
      }
    }
    return cur;
  }
  function postEffect(c, fx, val, w, h, clipOnly, frameIndex) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = clipOnly ? "source-atop" : "source-over";
    if (fx.type === "vignette") {
      const inten = Math.max(0, Math.min(100, val(fx, "intensity"))) / 100;
      const size = Math.max(0.1, Math.min(1, val(fx, "size") / 100));
      const r = Math.hypot(w, h) / 2;
      const g = c.createRadialGradient(w / 2, h / 2, r * size * 0.6, w / 2, h / 2, r);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, `rgba(0,0,0,${inten})`);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    } else if (fx.type === "noise") {
      const amt = Math.max(0, Math.min(100, val(fx, "amount"))) / 100;
      const tile = noiseTile(frameIndex % 6);
      const pat = c.createPattern(tile, "repeat");
      if (pat) {
        c.globalAlpha = amt * 0.5;
        c.globalCompositeOperation = clipOnly ? "source-atop" : "overlay";
        c.fillStyle = pat;
        c.fillRect(0, 0, w, h);
      }
    }
    c.restore();
  }

  // src/particles/particles.ts
  var PARTICLE_PRESETS = [
    { id: "smoke", label: "Fuma\xE7a" },
    { id: "fire", label: "Fogo" },
    { id: "rain", label: "Chuva" },
    { id: "snow", label: "Neve" },
    { id: "dust", label: "Poeira" },
    { id: "sparks", label: "Fa\xEDscas" },
    { id: "stars", label: "Estrelas" },
    { id: "magic", label: "M\xE1gicas" }
  ];
  function presetParams(preset, W, H) {
    const base = {
      count: 100,
      speed: 100,
      size: 10,
      life: 3,
      direction: -90,
      spread: 30,
      gravity: 0,
      wind: 0,
      color1: "#ffffff",
      color2: "#ffffff",
      emitterW: 300,
      emitterH: 40,
      shape: "soft",
      additive: false,
      grow: 0,
      turbulence: 0,
      seed: 1
    };
    const P2 = {
      smoke: { count: 60, speed: 90, size: 140, life: 4.5, direction: -90, spread: 30, gravity: -12, wind: 25, color1: "#a7adb8", color2: "#2f343d", emitterW: 320, emitterH: 50, grow: 1.6, turbulence: 50 },
      fire: { count: 240, speed: 300, size: 46, life: 1, direction: -90, spread: 22, gravity: -160, color1: "#ffb13b", color2: "#c81e00", emitterW: 220, emitterH: 30, additive: true, grow: -0.75, turbulence: 30 },
      rain: { count: 420, speed: 1900, size: 3, life: 1.2, direction: 100, spread: 2, color1: "#b5cdff", color2: "#7d97d6", emitterW: W * 1.4, emitterH: H * 1.2, shape: "line" },
      snow: { count: 240, speed: 90, size: 10, life: 12, direction: 90, spread: 24, wind: 25, color1: "#ffffff", color2: "#dde8ff", emitterW: W * 1.3, emitterH: H * 1.2, turbulence: 45 },
      dust: { count: 170, speed: 14, size: 5, life: 7, direction: 0, spread: 360, color1: "#f1e2b8", color2: "#bfa877", emitterW: W, emitterH: H, additive: true, turbulence: 25 },
      sparks: { count: 130, speed: 720, size: 3, life: 0.9, direction: -90, spread: 70, gravity: 950, color1: "#fff6c2", color2: "#ff7a00", emitterW: 60, emitterH: 20, shape: "line", additive: true },
      stars: { count: 120, speed: 2, size: 6, life: 5, direction: 0, spread: 360, color1: "#ffffff", color2: "#bcd4ff", emitterW: W, emitterH: H, shape: "star", additive: true },
      magic: { count: 160, speed: 130, size: 12, life: 2.6, direction: -90, spread: 360, gravity: -70, color1: "#d07bff", color2: "#2ee6d6", emitterW: 260, emitterH: 260, additive: true, grow: -0.8, turbulence: 90 }
    };
    return { ...base, ...P2[preset], seed: Math.floor(Math.random() * 1e3) };
  }
  function hash(n, k, seed) {
    let h = n * 374761393 + k * 668265263 + seed * 2147483647 | 0;
    h = Math.imul(h ^ h >>> 13, 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  var sprites = /* @__PURE__ */ new Map();
  function softSprite(r, g, b) {
    const key = `${r >> 3},${g >> 3},${b >> 3}`;
    let s = sprites.get(key);
    if (s) return s;
    s = makeCanvas(64, 64);
    const x = ctx2d(s);
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
    gr.addColorStop(0.4, `rgba(${r},${g},${b},0.55)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    if (sprites.size > 400) sprites.clear();
    sprites.set(key, s);
    return s;
  }
  function sampleParticles(p, t, preset) {
    const life = Math.max(0.05, p.life);
    const count = Math.max(0, Math.min(5e3, Math.round(p.count)));
    if (!count) return [];
    const rate = count / life;
    const out = [];
    const nMin = Math.max(0, Math.floor(t * rate));
    const nMax = Math.floor((t + life) * rate);
    const g = p.gravity;
    for (let n = nMin; n <= nMax; n++) {
      const birth = n / rate - life;
      const L = life * (0.6 + 0.4 * hash(n, 1, p.seed));
      const a = t - birth;
      if (a < 0 || a > L) continue;
      const u = a / L;
      const ang = (p.direction + (hash(n, 2, p.seed) - 0.5) * p.spread) * Math.PI / 180;
      const v = p.speed * (0.6 + 0.8 * hash(n, 3, p.seed));
      const vx = Math.cos(ang) * v + p.wind;
      const vy = Math.sin(ang) * v + g * a;
      let x = (hash(n, 4, p.seed) - 0.5) * p.emitterW + Math.cos(ang) * v * a + p.wind * a;
      let y = (hash(n, 5, p.seed) - 0.5) * p.emitterH + Math.sin(ang) * v * a + 0.5 * g * a * a;
      if (p.turbulence) {
        const ph = hash(n, 6, p.seed) * 6.283;
        x += Math.sin(a * 1.7 + ph) * p.turbulence * Math.min(1, u * 2);
        y += Math.cos(a * 1.3 + ph * 1.3) * p.turbulence * 0.6 * Math.min(1, u * 2);
      }
      const size = Math.max(0, p.size * (0.5 + hash(n, 7, p.seed)) * (1 + p.grow * u));
      let alpha = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.3);
      if (preset === "stars") alpha *= 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4 + hash(n, 8, p.seed) * 40));
      out.push({ x, y, size, alpha, t: u, vx, vy, r: hash(n, 9, p.seed) });
    }
    return out;
  }
  function drawParticles(ctx2, clip, t) {
    const p = clip.params;
    const parts = sampleParticles(p, t, clip.preset);
    const c12 = hexToRgb(p.color1), c2 = hexToRgb(p.color2);
    const prevOp = ctx2.globalCompositeOperation;
    const baseAlpha = ctx2.globalAlpha;
    if (p.additive) ctx2.globalCompositeOperation = "lighter";
    for (const q of parts) {
      const k = q.t;
      const r = Math.round(c12[0] + (c2[0] - c12[0]) * k), g = Math.round(c12[1] + (c2[1] - c12[1]) * k), b = Math.round(c12[2] + (c2[2] - c12[2]) * k);
      ctx2.globalAlpha = baseAlpha * q.alpha;
      const s = q.size;
      switch (p.shape) {
        case "soft":
          ctx2.drawImage(softSprite(r, g, b), q.x - s, q.y - s, s * 2, s * 2);
          break;
        case "circle":
          ctx2.fillStyle = `rgb(${r},${g},${b})`;
          ctx2.beginPath();
          ctx2.arc(q.x, q.y, s / 2, 0, Math.PI * 2);
          ctx2.fill();
          break;
        case "square":
          ctx2.fillStyle = `rgb(${r},${g},${b})`;
          ctx2.fillRect(q.x - s / 2, q.y - s / 2, s, s);
          break;
        case "line": {
          const sp = Math.hypot(q.vx, q.vy) || 1;
          const len = Math.min(220, sp * 0.03);
          ctx2.strokeStyle = `rgb(${r},${g},${b})`;
          ctx2.lineWidth = Math.max(1, s * 0.6);
          ctx2.lineCap = "round";
          ctx2.beginPath();
          ctx2.moveTo(q.x, q.y);
          ctx2.lineTo(q.x - q.vx / sp * len, q.y - q.vy / sp * len);
          ctx2.stroke();
          break;
        }
        case "star": {
          ctx2.fillStyle = `rgb(${r},${g},${b})`;
          ctx2.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 ? s * 0.25 : s;
            const a = i * Math.PI / 4;
            ctx2.lineTo(q.x + Math.cos(a) * rad, q.y + Math.sin(a) * rad);
          }
          ctx2.closePath();
          ctx2.fill();
          break;
        }
      }
    }
    ctx2.globalAlpha = baseAlpha;
    ctx2.globalCompositeOperation = prevOp;
    return { w: p.emitterW, h: p.emitterH };
  }

  // src/text/text.ts
  var hasNativeSpacing = typeof CanvasRenderingContext2D !== "undefined" && "letterSpacing" in CanvasRenderingContext2D.prototype;
  function fontString(s, size = s.size) {
    const fam = /\s/.test(s.font) ? `"${s.font}"` : s.font;
    const w = s.weight || (s.bold ? 700 : 400);
    return `${s.italic ? "italic " : ""}${w} ${size}px ${fam}, Arial, sans-serif`;
  }
  function setFont(ctx2, s, size, spacing) {
    ctx2.font = fontString(s, size);
    if (hasNativeSpacing) ctx2.letterSpacing = `${spacing}px`;
  }
  function measure(ctx2, text, spacing) {
    const w = ctx2.measureText(text).width;
    return hasNativeSpacing ? w : w + spacing * Math.max(0, text.length - 1);
  }
  function layoutText(ctx2, text, s, W, size = s.size, spacing = s.letterSpacing || 0) {
    setFont(ctx2, s, size, spacing);
    const maxW = W * s.maxWidth / 100;
    const spaceW = measure(ctx2, " ", 0) + spacing;
    const lines = [];
    let idx = 0;
    for (const para of text.split("\n")) {
      const words = para.split(/ +/).filter((w, i, a) => w || a.length === 1);
      let line = [];
      let lw = 0;
      for (const w of words) {
        const ww = measure(ctx2, w, spacing);
        if (line.length && lw + spaceW + ww > maxW) {
          lines.push(line);
          line = [];
          lw = 0;
        }
        line.push({ text: w, index: idx++, x: lw + (line.length ? spaceW : 0), y: 0, w: ww, line: lines.length });
        lw += (line.length > 1 ? spaceW : 0) + ww;
      }
      lines.push(line);
    }
    const lineH = size * s.lineHeight;
    let width = 0;
    for (const l of lines) {
      const last = l[l.length - 1];
      width = Math.max(width, last ? last.x + last.w : 0);
    }
    const pad = s.boxColor ? size * 0.35 : 0;
    const innerW = width;
    const top = -(lines.length * lineH) / 2 + lineH / 2;
    lines.forEach((l, li) => {
      const last = l[l.length - 1];
      const lwid = last ? last.x + last.w : 0;
      const off = s.align === "left" ? -innerW / 2 : s.align === "right" ? innerW / 2 - lwid : -lwid / 2;
      for (const b of l) {
        b.x += off;
        b.y = top + li * lineH;
      }
    });
    return { lines, width: width + pad * 2 + s.strokeWidth, height: lines.length * lineH + pad * 2, lineH, pad, innerW, spaceW };
  }
  function roundRect(ctx2, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx2.beginPath();
    ctx2.moveTo(x + r, y);
    ctx2.arcTo(x + w, y, x + w, y + h, r);
    ctx2.arcTo(x + w, y + h, x, y + h, r);
    ctx2.arcTo(x, y + h, x, y, r);
    ctx2.arcTo(x, y, x + w, y, r);
    ctx2.closePath();
  }
  function drawRun(ctx2, text, x, y, spacing, stroke) {
    if (hasNativeSpacing || !spacing) {
      stroke ? ctx2.strokeText(text, x, y) : ctx2.fillText(text, x, y);
      return;
    }
    let cx = x;
    for (const ch of text) {
      stroke ? ctx2.strokeText(ch, cx, y) : ctx2.fillText(ch, cx, y);
      cx += ctx2.measureText(ch).width + spacing;
    }
  }
  function drawText(ctx2, text, s, W, opts = {}) {
    const size = opts.size ?? s.size;
    const spacing = opts.spacing ?? s.letterSpacing ?? 0;
    const lay = layoutText(ctx2, text, s, W, size, spacing);
    if (s.boxColor) {
      ctx2.fillStyle = s.boxColor;
      roundRect(ctx2, -lay.width / 2, -lay.height / 2, lay.width, lay.height, size * 0.2);
      ctx2.fill();
    }
    setFont(ctx2, s, size, spacing);
    ctx2.textAlign = "left";
    ctx2.textBaseline = "middle";
    ctx2.lineJoin = "round";
    let fill = s.color;
    if (s.gradient?.enabled) {
      const a = s.gradient.angle * Math.PI / 180;
      const rx = Math.cos(a) * lay.width / 2, ry = Math.sin(a) * lay.height / 2;
      const g = ctx2.createLinearGradient(-rx, -ry, rx, ry);
      g.addColorStop(0, s.color);
      g.addColorStop(1, s.gradient.color2);
      fill = g;
    }
    const total = lay.lines.reduce((n, l) => n + l.reduce((m, w) => m + w.text.length, 0), 0);
    let budget = opts.chars == null ? Infinity : Math.floor(total * Math.min(1, Math.max(0, opts.chars)) + 1e-6);
    const baseAlpha = ctx2.globalAlpha;
    for (const line of lay.lines) {
      for (const w of line) {
        if (budget <= 0) break;
        if (opts.visibleWords != null && w.index >= opts.visibleWords) {
          budget = 0;
          break;
        }
        const visible = w.text.slice(0, budget);
        budget -= w.text.length;
        const ws = opts.wordStyle?.(w.index) || null;
        ctx2.save();
        const sc = ws?.scale ?? 1;
        const cx = w.x + w.w / 2, cy = w.y + (ws?.dy || 0);
        if (sc !== 1) {
          ctx2.translate(cx, cy);
          ctx2.scale(sc, sc);
          ctx2.translate(-cx, -cy);
        }
        if (ws?.alpha != null) ctx2.globalAlpha = baseAlpha * ws.alpha;
        if (ws?.box) {
          ctx2.fillStyle = ws.box;
          roundRect(ctx2, w.x - size * 0.12, cy - lay.lineH * 0.46, w.w + size * 0.24, lay.lineH * 0.92, size * 0.14);
          ctx2.fill();
        }
        if (s.shadow) {
          ctx2.shadowColor = s.shadowColor;
          ctx2.shadowBlur = s.shadowBlur;
          ctx2.shadowOffsetY = s.shadowBlur / 3;
        }
        if (s.strokeWidth > 0) {
          ctx2.strokeStyle = s.strokeColor;
          ctx2.lineWidth = s.strokeWidth;
          drawRun(ctx2, visible, w.x, cy, spacing, true);
          ctx2.shadowColor = "transparent";
        }
        ctx2.fillStyle = ws?.color || fill;
        drawRun(ctx2, visible, w.x, cy, spacing, false);
        ctx2.restore();
      }
    }
    ctx2.shadowColor = "transparent";
    return lay;
  }

  // src/engine/captions.ts
  var CAPTION_ANIMS = [
    { id: "none", label: "Est\xE1tica" },
    { id: "wordByWord", label: "Palavra por palavra" },
    { id: "letterByLetter", label: "Letra por letra" },
    { id: "highlight", label: "Destaque da palavra" },
    { id: "karaoke", label: "Karaok\xEA" },
    { id: "bounce", label: "Bounce" },
    { id: "pop", label: "Pop" },
    { id: "zoom", label: "Zoom na palavra" },
    { id: "colorChange", label: "Mudan\xE7a de cor" }
  ];
  var CAPTION_STYLES = [
    { id: "classico", label: "Cl\xE1ssico", style: { font: "Arial", size: 54, weight: 600, color: "#ffffff", strokeWidth: 0, shadow: true, shadowBlur: 8, boxColor: "rgba(0,0,0,0.6)", italic: false }, highlight: "#ffffff", anim: "none" },
    { id: "moderno", label: "Moderno", style: { font: "Arial", size: 66, weight: 800, color: "#ffffff", strokeWidth: 0, shadow: true, shadowBlur: 24, boxColor: null }, highlight: "#2ee6d6", anim: "highlight" },
    { id: "shorts", label: "Shorts", style: { font: "Impact", size: 86, weight: 900, color: "#ffffff", strokeColor: "#000000", strokeWidth: 12, shadow: false, boxColor: null }, highlight: "#ffe14d", anim: "highlight" },
    { id: "tiktok", label: "TikTok", style: { font: "Arial", size: 76, weight: 900, color: "#ffffff", strokeColor: "#000000", strokeWidth: 8, shadow: true, shadowBlur: 10, boxColor: null }, highlight: "#fe2c55", anim: "pop" },
    { id: "cinema", label: "Cinema", style: { font: "Georgia", size: 48, weight: 400, color: "#f3efe2", strokeWidth: 0, shadow: true, shadowBlur: 6, boxColor: null, italic: true }, highlight: "#f3efe2", anim: "none" },
    { id: "destaque", label: "Destaque de palavra", style: { font: "Arial", size: 78, weight: 900, color: "#ffffff", strokeColor: "#000000", strokeWidth: 6, shadow: false, boxColor: null }, highlight: "#7c5cff", anim: "karaoke" }
  ];
  function distributeWords(text, duration) {
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const weights2 = words.map((w) => 0.35 + w.length);
    const total = weights2.reduce((a, b) => a + b, 0);
    let t = 0;
    return words.map((w, i) => {
      const d = weights2[i] / total * duration;
      const out = { text: w, start: Math.round(t * 1e3) / 1e3, end: Math.round((t + d) * 1e3) / 1e3 };
      t += d;
      return out;
    });
  }
  function currentWordIndex(words, lt) {
    for (let i = 0; i < words.length; i++) if (lt >= words[i].start && lt < words[i].end) return i;
    return lt >= (words[words.length - 1]?.end ?? 0) ? words.length - 1 : -1;
  }
  function drawCaption(ctx2, clip, lt, W) {
    const words = clip.words.length ? clip.words : distributeWords(clip.text, clip.duration);
    const text = words.map((w) => w.text).join(" ");
    const cur = currentWordIndex(words, lt);
    const hl = clip.highlightColor;
    const anim = clip.captionAnim;
    let visibleWords;
    let chars;
    let wordStyle;
    const prog = (i) => {
      const w = words[i];
      return w ? Math.min(1, Math.max(0, (lt - w.start) / Math.max(0.05, Math.min(0.25, w.end - w.start)))) : 0;
    };
    switch (anim) {
      case "wordByWord":
        visibleWords = cur + 1;
        break;
      case "letterByLetter": {
        const total = words.reduce((n, w) => n + w.text.length, 0) || 1;
        let shown = 0;
        for (const w of words) {
          if (lt >= w.end) shown += w.text.length;
          else if (lt > w.start) shown += Math.floor((lt - w.start) / (w.end - w.start) * w.text.length);
        }
        chars = shown / total;
        break;
      }
      case "highlight":
        wordStyle = (i) => i === cur ? { color: hl, scale: 1.08 } : null;
        break;
      case "karaoke":
        wordStyle = (i) => i === cur ? { box: hl } : i < cur ? { color: hl } : null;
        break;
      case "bounce":
        visibleWords = cur + 1;
        wordStyle = (i) => i === cur ? { dy: -Math.sin(prog(i) * Math.PI) * clip.style.size * 0.25, color: hl } : null;
        break;
      case "pop":
        visibleWords = cur + 1;
        wordStyle = (i) => i === cur ? { scale: Math.max(0.01, backOut(prog(i))), color: hl } : null;
        break;
      case "zoom":
        wordStyle = (i) => i === cur ? { scale: 1 + 0.25 * Math.sin(prog(i) * Math.PI / 2), color: hl } : null;
        break;
      case "colorChange":
        wordStyle = (i) => i <= cur ? { color: hl } : null;
        break;
    }
    const lay = drawText(ctx2, text, clip.style, W, { chars, visibleWords, wordStyle });
    return { w: lay.width, h: lay.height };
  }

  // src/engine/transitions.ts
  var TRANSITIONS = [
    { id: "none", label: "Corte seco" },
    { id: "fade", label: "Fade (preto)" },
    { id: "dissolve", label: "Dissolve" },
    { id: "slideLeft", label: "Slide \u2190" },
    { id: "slideUp", label: "Slide \u2191" },
    { id: "zoom", label: "Zoom" },
    { id: "wipe", label: "Wipe" },
    { id: "flash", label: "Flash" }
  ];
  function compositeTransition(ctx2, a, b, type, p, w, h) {
    p = Math.max(0, Math.min(1, p));
    const e = ease("easeInOut", p);
    const A = a, B = b;
    ctx2.save();
    ctx2.setTransform(1, 0, 0, 1, 0, 0);
    ctx2.globalAlpha = 1;
    ctx2.globalCompositeOperation = "source-over";
    switch (type) {
      case "fade":
        ctx2.fillStyle = "#000";
        ctx2.fillRect(0, 0, w, h);
        if (p < 0.5) {
          ctx2.globalAlpha = 1 - p * 2;
          ctx2.drawImage(A, 0, 0);
        } else {
          ctx2.globalAlpha = p * 2 - 1;
          ctx2.drawImage(B, 0, 0);
        }
        break;
      case "dissolve":
        ctx2.drawImage(A, 0, 0);
        ctx2.globalAlpha = e;
        ctx2.drawImage(B, 0, 0);
        break;
      case "slideLeft":
        ctx2.drawImage(A, -e * w, 0);
        ctx2.drawImage(B, (1 - e) * w, 0);
        break;
      case "slideUp":
        ctx2.drawImage(A, 0, -e * h);
        ctx2.drawImage(B, 0, (1 - e) * h);
        break;
      case "zoom": {
        ctx2.fillStyle = "#000";
        ctx2.fillRect(0, 0, w, h);
        const sa = 1 + e * 0.6;
        ctx2.globalAlpha = 1 - e;
        ctx2.drawImage(A, (w - w * sa) / 2, (h - h * sa) / 2, w * sa, h * sa);
        const sb = 0.6 + 0.4 * e;
        ctx2.globalAlpha = e;
        ctx2.drawImage(B, (w - w * sb) / 2, (h - h * sb) / 2, w * sb, h * sb);
        break;
      }
      case "wipe": {
        ctx2.drawImage(A, 0, 0);
        const x = e * w;
        ctx2.drawImage(B, 0, 0, x, h, 0, 0, x, h);
        ctx2.fillStyle = "rgba(255,255,255,0.85)";
        if (p > 0 && p < 1) ctx2.fillRect(x - Math.max(2, w * 4e-3), 0, Math.max(2, w * 4e-3), h);
        break;
      }
      case "flash":
        ctx2.drawImage(p < 0.5 ? A : B, 0, 0);
        ctx2.globalAlpha = 1 - Math.abs(p * 2 - 1);
        ctx2.fillStyle = "#fff";
        ctx2.fillRect(0, 0, w, h);
        break;
      default:
        ctx2.drawImage(B, 0, 0);
    }
    ctx2.restore();
  }

  // src/engine/render.ts
  var defaultPool = new LayerPool();
  function animEffect(preset, p, W, H, st, lt) {
    if (preset === "none" || p >= 1) return;
    p = Math.max(0, p);
    const e = ease("easeOut", p);
    switch (preset) {
      case "fade":
        st.opacity *= p;
        break;
      case "slideUp":
        st.y += (1 - e) * H * 0.12;
        st.opacity *= p;
        break;
      case "slideDown":
        st.y -= (1 - e) * H * 0.12;
        st.opacity *= p;
        break;
      case "slideLeft":
        st.x += (1 - e) * W * 0.4;
        st.opacity *= p;
        break;
      case "slideRight":
        st.x -= (1 - e) * W * 0.4;
        st.opacity *= p;
        break;
      case "zoom":
        st.scale *= 0.4 + 0.6 * e;
        st.opacity *= p;
        break;
      case "pop":
        st.scale *= Math.max(0, backOut(p));
        st.opacity *= Math.min(1, p * 3);
        break;
      case "bounce":
        st.y -= (1 - bounceOut(p)) * H * 0.25;
        st.opacity *= Math.min(1, p * 4);
        break;
      case "typewriter":
        st.chars *= p;
        break;
      case "shake": {
        const a = (1 - p) * W * 0.035;
        st.x += smoothNoise(lt * 30, 1.1) * a;
        st.y += smoothNoise(lt * 30, 3.3) * a;
        st.rotation += smoothNoise(lt * 30, 8.8) * (1 - p) * 6;
        st.opacity *= Math.min(1, p * 4);
        break;
      }
      case "glitch": {
        const step = Math.floor(lt * 24);
        const r = Math.sin(step * 91.7) * 43758.5;
        const rr = r - Math.floor(r);
        st.x += (rr - 0.5) * W * 0.08 * (1 - p);
        st.opacity *= rr < 0.25 * (1 - p) ? 0.15 : Math.min(1, 0.4 + p);
        st.sx *= 1 + (rr - 0.5) * 0.3 * (1 - p);
        break;
      }
    }
  }
  function resolveClip(clip, lt, W, H) {
    const st = {
      x: valueAt(clip, "x", lt),
      y: valueAt(clip, "y", lt),
      scale: valueAt(clip, "scale", lt) / 100,
      sx: valueAt(clip, "scaleX", lt) / 100,
      sy: valueAt(clip, "scaleY", lt) / 100,
      rotation: valueAt(clip, "rotation", lt),
      opacity: Math.min(1, Math.max(0, valueAt(clip, "opacity", lt) / 100)),
      blur: Math.max(0, valueAt(clip, "blur", lt)),
      chars: 1
    };
    const a = clip.anim;
    if (a.in !== "none" && a.inDuration > 0) animEffect(a.in, lt / a.inDuration, W, H, st, lt);
    if (a.out !== "none" && a.outDuration > 0) animEffect(a.out, (clip.duration - lt) / a.outDuration, W, H, st, lt);
    return st;
  }
  function matrixOf(ctx2, k) {
    const m = ctx2.getTransform();
    return [m.a / k, m.b / k, m.c / k, m.d / k, m.e / k, m.f / k];
  }
  function blendOp(track) {
    return track.blend && track.blend !== "normal" ? track.blend : "source-over";
  }
  function drawContent(ctx2, project, clip, lt, st, opt) {
    const { width: W, height: H } = project.settings;
    if (clip.type === "image" || clip.type === "video") {
      let img = null;
      if (clip.type === "image") img = opt.getImage(clip.assetId);
      else if (opt.getVideoFrame) {
        const src = clip.reverse ? clip.trimIn + (clip.duration - lt) * clip.speed : clip.trimIn + lt * clip.speed;
        img = opt.getVideoFrame(clip, Math.max(0, src));
      }
      const asset = project.assets.find((a) => a.id === clip.assetId);
      const iw = img?.width || asset?.width || 400;
      const ih = img?.height || asset?.height || 400;
      const fit = clip.fit === "cover" ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
      const w = iw * fit, h = ih * fit;
      const cr = clip.crop || { left: 0, right: 0, top: 0, bottom: 0 };
      const l = cr.left / 100, r = cr.right / 100, t = cr.top / 100, b = cr.bottom / 100;
      const sw = Math.max(1e-3, 1 - l - r), sh = Math.max(1e-3, 1 - t - b);
      if (img) ctx2.drawImage(img, iw * l, ih * t, iw * sw, ih * sh, -w / 2 + w * l, -h / 2 + h * t, w * sw, h * sh);
      else if (opt.placeholders) {
        ctx2.fillStyle = "#1d2230";
        ctx2.fillRect(-w / 2, -h / 2, w, h);
      }
      return { w, h };
    }
    if (clip.type === "text") {
      const lay = drawText(ctx2, clip.text, clip.style, W, {
        size: valueAt(clip, "text.size", lt),
        spacing: valueAt(clip, "text.letterSpacing", lt),
        chars: st.chars
      });
      return { w: lay.width, h: lay.height };
    }
    if (clip.type === "subtitle") return drawCaption(ctx2, clip, lt, W);
    if (clip.type === "particles") return drawParticles(ctx2, clip, lt);
    return { w: 0, h: 0 };
  }
  function drawClip(target, project, clip, lt, cam, track, opt, frameIndex) {
    const { width: W, height: H } = project.settings;
    const k = opt.pixelScale;
    const st = resolveClip(clip, lt, W, H);
    const alpha = st.opacity * ((track.opacity ?? 100) / 100);
    if (alpha <= 1e-3 || st.scale === 0 || st.sx === 0 || st.sy === 0) return null;
    const fxs = opt.lowQuality ? activeEffects(clip.effects).filter((e) => effectDef(e.type).pipeline === "filter") : activeEffects(clip.effects);
    const val = (fx, key) => valueAt(clip, `fx.${fx.id}.${key}`, lt);
    const shake = shakeOffset(fxs, val, lt);
    const filter = filterString(fxs, val, k, st.blur);
    const useLayer = needsLayer(fxs);
    const pool = opt.pool || defaultPool;
    const cw = Math.round(W * k), ch = Math.round(H * k);
    let layer = null;
    const c = useLayer ? ctx2d(layer = pool.acquire(cw, ch)) : target;
    c.save();
    c.setTransform(k, 0, 0, k, 0, 0);
    applyCamera(c, cam, W, H);
    const pm = matrixOf(c, k);
    c.translate(W / 2 + st.x + shake.x, H / 2 + st.y + shake.y);
    c.rotate(st.rotation * Math.PI / 180);
    c.scale(st.scale * st.sx, st.scale * st.sy);
    const m = matrixOf(c, k);
    if (!useLayer) {
      c.globalAlpha = alpha;
      c.globalCompositeOperation = blendOp(track);
      if (filter !== "none") c.filter = filter;
    }
    const size = drawContent(c, project, clip, lt, st, opt);
    c.restore();
    if (useLayer && layer) {
      const out = applyLayerEffects(pool, layer, fxs, val, lt, k, true, frameIndex);
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.globalAlpha = alpha;
      target.globalCompositeOperation = blendOp(track);
      if (filter !== "none") target.filter = filter;
      target.drawImage(out, 0, 0);
      target.restore();
      if (out !== layer) pool.release(out);
      pool.release(layer);
    }
    return { clipId: clip.id, m, pm, w: size.w, h: size.h, cx: m[4], cy: m[5], rotation: Math.atan2(m[1], m[0]) * 180 / Math.PI };
  }
  function renderScene(ctx2, project, scene, lt, opt, frameIndex = 0) {
    const { width: W, height: H } = project.settings;
    const k = opt.pixelScale;
    const pool = opt.pool || defaultPool;
    const cw = Math.round(W * k), ch = Math.round(H * k);
    const sceneFx = opt.lowQuality ? [] : activeEffects(scene.effects);
    const camObj = cameraOf(scene);
    const val = (fx, key) => valueAt(camObj, `fx.${fx.id}.${key}`, lt);
    let sceneLayer = null;
    const c = sceneFx.length ? ctx2d(sceneLayer = pool.acquire(cw, ch)) : ctx2;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = scene.background || "#000";
    c.fillRect(0, 0, cw, ch);
    c.restore();
    const cam = resolveCamera(scene, lt);
    const drawn = [];
    for (let ti = project.tracks.length - 1; ti >= 0; ti--) {
      const track = project.tracks[ti];
      if (track.hidden || track.kind === "audio") continue;
      for (const clip of scene.clips) {
        if (clip.trackId !== track.id || clip.type === "audio") continue;
        if (lt < clip.start - 1e-9 || lt >= clip.start + clip.duration - 1e-9) continue;
        const item = drawClip(c, project, clip, lt - clip.start, cam, track, opt, frameIndex);
        if (item) drawn.push(item);
      }
    }
    if (sceneLayer) {
      const out = applyLayerEffects(pool, sceneLayer, sceneFx, val, lt, k, false, frameIndex);
      const shake = shakeOffset(sceneFx, val, lt);
      ctx2.save();
      ctx2.setTransform(1, 0, 0, 1, 0, 0);
      const filter = filterString(sceneFx, val, k);
      if (filter !== "none") ctx2.filter = filter;
      ctx2.drawImage(out, shake.x * k, shake.y * k);
      ctx2.restore();
      if (out !== sceneLayer) pool.release(out);
      pool.release(sceneLayer);
    }
    return drawn;
  }
  function renderFrame(ctx2, project, t, opt) {
    const { width: W, height: H } = project.settings;
    const k = opt.pixelScale;
    const frameIndex = Math.round(t * project.settings.fps);
    const { scene, index, start } = sceneAt(project, t);
    const lt = t - start;
    const tr = scene.transition;
    if (index > 0 && tr && tr.type !== "none" && tr.duration > 0 && lt < tr.duration) {
      const pool = opt.pool || defaultPool;
      const cw = Math.round(W * k), ch = Math.round(H * k);
      const prev = project.scenes[index - 1];
      const a = pool.acquire(cw, ch), b = pool.acquire(cw, ch);
      renderScene(ctx2d(a), project, prev, Math.max(0, prev.duration - 1e-4), opt, frameIndex);
      const items2 = renderScene(ctx2d(b), project, scene, lt, opt, frameIndex);
      compositeTransition(ctx2, a, b, tr.type, lt / tr.duration, cw, ch);
      pool.release(a);
      pool.release(b);
      return items2;
    }
    return renderScene(ctx2, project, scene, lt, opt, frameIndex);
  }
  function invertPoint(m, px, py) {
    const [a, b, c, d, e, f] = m;
    const det = a * d - b * c || 1e-9;
    const x = px - e, y = py - f;
    return { x: (d * x - c * y) / det, y: (-b * x + a * y) / det };
  }
  function applyMatrix(m, x, y) {
    return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
  }
  function hitTest(items2, px, py) {
    for (let i = items2.length - 1; i >= 0; i--) {
      const it = items2[i];
      let m = it.m;
      if (!m) {
        const r = it.rotation * Math.PI / 180;
        m = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), it.cx, it.cy];
      }
      const p = invertPoint(m, px, py);
      if (Math.abs(p.x) <= it.w / 2 && Math.abs(p.y) <= it.h / 2) return it.clipId;
    }
    return null;
  }

  // src/store/motion.ts
  function resolveOwner(p, owner) {
    if (owner.startsWith("clip:")) {
      const f = findClip(p, owner.slice(5));
      return f ? { obj: f.clip, start: f.sceneStart + f.clip.start, duration: f.clip.duration, label: f.clip.name } : null;
    }
    if (owner.startsWith("cam:")) {
      const i = p.scenes.findIndex((s) => s.id === owner.slice(4));
      if (i < 0) return null;
      return { obj: cameraOf(p.scenes[i]), start: sceneStarts(p)[i], duration: p.scenes[i].duration, label: `C\xE2mera \xB7 ${p.scenes[i].name}` };
    }
    return null;
  }
  function currentOwner() {
    const s = getState().selection;
    if (s.clipId) return "clip:" + s.clipId;
    if (s.cameraSceneId) return "cam:" + s.cameraSceneId;
    return null;
  }
  function selectKey(owner, t) {
    const p = getState().project;
    const o = resolveOwner(p, owner);
    if (!o) return;
    if (owner.startsWith("clip:")) select({ clipId: owner.slice(5), key: { owner, t } });
    else select({ cameraSceneId: owner.slice(4), key: { owner, t } });
    seek(o.start + t);
  }
  function moveKeys(owner, from, to, mergeKey) {
    const fps = getState().project.settings.fps;
    const snapped = Math.round(to * fps) / fps;
    commit("Mover keyframe", (p) => {
      const o = resolveOwner(p, owner);
      if (o) moveKeyframesAt(o.obj, from, snapped, fps);
    }, { merge: mergeKey });
    setState({ selection: { ...getState().selection, key: { owner, t: round3(Math.max(0, snapped)) } } });
  }
  function deleteSelectedKeys() {
    const k = getState().selection.key;
    if (!k) return;
    const fps = getState().project.settings.fps;
    commit("Excluir keyframes", (p) => {
      const o = resolveOwner(p, k.owner);
      if (!o) return;
      for (const path of Object.keys(o.obj.keyframes)) {
        const left = o.obj.keyframes[path].filter((x) => Math.abs(x.t - k.t) > 0.5 / fps);
        if (left.length) o.obj.keyframes[path] = left;
        else delete o.obj.keyframes[path];
      }
    });
    setState({ selection: { ...getState().selection, key: null } });
  }
  var clipboard = null;
  function copySelection() {
    const s = getState();
    const fps = s.project.settings.fps;
    if (s.selection.key) {
      const o = resolveOwner(s.project, s.selection.key.owner);
      if (!o) return;
      const keys = copyKeysAt(o.obj, s.selection.key.t, fps);
      clipboard = { kind: "keys", keys };
      toast(`${keys.length} keyframe(s) copiado(s)`);
    } else if (s.selection.clipId) {
      const f = findClip(s.project, s.selection.clipId);
      if (f) {
        clipboard = { kind: "clip", clip: JSON.parse(JSON.stringify(f.clip)) };
        toast("Clipe copiado");
      }
    }
  }
  function paste() {
    const s = getState();
    if (!clipboard) {
      toast("Nada copiado.");
      return;
    }
    if (clipboard.kind === "keys") {
      const owner = currentOwner();
      if (!owner) {
        toast("Selecione um clipe ou a c\xE2mera para colar keyframes.");
        return;
      }
      const o = resolveOwner(s.project, owner);
      const lt = s.time - o.start;
      if (lt < -1e-6 || lt > o.duration + 1e-6) {
        toast("Posicione o cursor dentro do clipe para colar.");
        return;
      }
      const keys = clipboard.keys;
      let n = 0;
      commit("Colar keyframes", (p) => {
        const oo = resolveOwner(p, owner);
        if (oo) n = pasteKeys(oo.obj, keys, lt);
      });
      setState({ selection: { ...getState().selection, key: { owner, t: round3(lt) } } });
      toast(`${n} keyframe(s) colado(s)`);
    } else {
      const src = clipboard.clip;
      let id = "";
      commit("Colar clipe", (p) => {
        const { scene, start } = sceneAt(p, s.time);
        const c = cloneClip(src);
        c.start = round3(Math.max(0, Math.min(s.time - start, scene.duration - Math.min(c.duration, scene.duration))));
        c.duration = Math.min(c.duration, scene.duration);
        if (!p.tracks.find((t) => t.id === c.trackId)) c.trackId = ensureTrack(p, c.type);
        scene.clips.push(c);
        id = c.id;
      });
      select({ clipId: id });
    }
  }
  function duplicateSelectedKeys() {
    const s = getState();
    const k = s.selection.key;
    if (!k) return;
    const o = resolveOwner(s.project, k.owner);
    if (!o) return;
    const fps = s.project.settings.fps;
    const lt = s.time - o.start;
    const target = Math.abs(lt - k.t) < 0.5 / fps ? k.t + 0.5 : lt;
    if (target > o.duration) {
      toast("O destino fica fora do clipe.");
      return;
    }
    const keys = copyKeysAt(o.obj, k.t, fps);
    commit("Duplicar keyframes", (p) => {
      const oo = resolveOwner(p, k.owner);
      if (oo) pasteKeys(oo.obj, keys, target);
    });
    selectKey(k.owner, round3(target));
  }
  function fxHost(p, target) {
    if ("clipId" in target) {
      const c = findClip(p, target.clipId)?.clip;
      return c ? { obj: c, effects: c.effects } : null;
    }
    const s = p.scenes.find((x) => x.id === target.sceneId);
    return s ? { obj: cameraOf(s), effects: s.effects } : null;
  }
  function addEffect(target, type) {
    commit("Adicionar efeito", (p) => {
      fxHost(p, target)?.effects.push(createEffect(type));
    });
  }
  function removeEffect(target, fxId) {
    commit("Remover efeito", (p) => {
      const h = fxHost(p, target);
      if (!h) return;
      const i = h.effects.findIndex((e) => e.id === fxId);
      if (i >= 0) h.effects.splice(i, 1);
      pruneKeyframes(h.obj);
    });
  }
  function updateEffect(target, fxId, fn, merge) {
    commit("Editar efeito", (p) => {
      const fx = fxHost(p, target)?.effects.find((e) => e.id === fxId);
      if (fx) fn(fx);
    }, { merge });
  }
  function moveEffect(target, fxId, dir) {
    commit("Ordem dos efeitos", (p) => {
      const list = fxHost(p, target)?.effects;
      if (!list) return;
      const i = list.findIndex((e) => e.id === fxId), j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
    });
  }
  function setEffectParam(target, fxId, key, value, lt, merge) {
    commit("Par\xE2metro do efeito", (p) => {
      const h = fxHost(p, target);
      if (h) setPropAt(h.obj, `fx.${fxId}.${key}`, lt, value, p.settings.fps);
    }, { merge });
  }
  function addParticles(preset) {
    const s = getState();
    let id = "";
    commit("Adicionar part\xEDculas", (p) => {
      const { scene, start } = sceneAt(p, s.time);
      const local = Math.max(0, Math.min(s.time - start, scene.duration - 0.5));
      const st = local < 0.05 ? 0 : round3(local);
      const params = presetParams(preset, p.settings.width, p.settings.height);
      const c = createParticleClip(ensureTrack(p, "particles"), st, round3(scene.duration - st), preset, params);
      c.name = { smoke: "Fuma\xE7a", fire: "Fogo", rain: "Chuva", snow: "Neve", dust: "Poeira", sparks: "Fa\xEDscas", stars: "Estrelas", magic: "M\xE1gicas" }[preset];
      if (preset === "fire" || preset === "smoke" || preset === "sparks") c.transform.y = Math.round(p.settings.height * 0.3);
      scene.clips.push(c);
      id = c.id;
    });
    select({ clipId: id });
  }
  function cameraPreset(sceneId, preset, focus, intensity = 1) {
    commit("C\xE2mera: " + preset, (p) => {
      const sc = p.scenes.find((x) => x.id === sceneId);
      if (sc) applyCameraPreset(p, sc, preset, focus, intensity);
    });
    select({ cameraSceneId: sceneId });
  }
  function resetCamera(sceneId) {
    commit("Redefinir c\xE2mera", (p) => {
      const sc = p.scenes.find((x) => x.id === sceneId);
      if (sc) {
        for (const k of Object.keys(sc.camera.keyframes)) if (!k.startsWith("fx.")) delete sc.camera.keyframes[k];
        Object.assign(sc.camera.transform, { x: 0, y: 0, zoom: 100, rotation: 0, shake: 0 });
      }
    });
  }
  function setTransition(sceneId, type, duration, merge) {
    commit("Transi\xE7\xE3o", (p) => {
      const sc = p.scenes.find((x) => x.id === sceneId);
      if (!sc) return;
      sc.transition.type = type;
      if (duration != null) sc.transition.duration = round3(Math.max(0.1, Math.min(sc.duration, duration)));
    }, { merge });
  }
  function duplicateTrack(trackId) {
    let newId = "";
    commit("Duplicar camada", (p) => {
      const i = p.tracks.findIndex((t2) => t2.id === trackId);
      if (i < 0) return;
      const t = { ...p.tracks[i], id: uid("trk_"), name: p.tracks[i].name + " (c\xF3pia)" };
      p.tracks.splice(i, 0, t);
      newId = t.id;
      for (const s of p.scenes) {
        for (const c of s.clips.filter((x) => x.trackId === trackId)) {
          const n = cloneClip(c);
          n.trackId = t.id;
          s.clips.push(n);
        }
      }
    });
    if (newId) select({ trackId: newId });
  }
  function alignSelected(mode) {
    const s = getState();
    const id = s.selection.clipId;
    const it = getDrawn(id);
    const f = findClip(s.project, id);
    if (!it || !f) {
      toast("Selecione um elemento vis\xEDvel na pr\xE9via.");
      return;
    }
    const { width: W, height: H } = s.project.settings;
    const corners2 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => applyMatrix(it.m, x * it.w / 2, y * it.h / 2));
    const minX = Math.min(...corners2.map((c) => c.x)), maxX = Math.max(...corners2.map((c) => c.x));
    const minY = Math.min(...corners2.map((c) => c.y)), maxY = Math.max(...corners2.map((c) => c.y));
    let dx = 0, dy = 0;
    if (mode === "left") dx = -minX;
    if (mode === "right") dx = W - maxX;
    if (mode === "hcenter") dx = W / 2 - (minX + maxX) / 2;
    if (mode === "top") dy = -minY;
    if (mode === "bottom") dy = H - maxY;
    if (mode === "vcenter") dy = H / 2 - (minY + maxY) / 2;
    const o = invertPoint(it.pm, it.pm[4] + dx, it.pm[5] + dy);
    const lt = s.time - f.sceneStart - f.clip.start;
    commit("Alinhar", (p) => {
      const c = findClip(p, id).clip;
      setPropAt(c, "x", lt, Math.round(valueAt(c, "x", lt) + o.x), p.settings.fps);
      setPropAt(c, "y", lt, Math.round(valueAt(c, "y", lt) + o.y), p.settings.fps);
    });
  }

  // src/subtitles/timing.ts
  function weights(words) {
    return words.map((w) => 0.35 + w.length);
  }
  function timeWords(words, segments) {
    const total = segments.reduce((a, s) => a + (s.end - s.start), 0);
    if (!words.length || total <= 0) return [];
    const toGlobal = (x) => {
      let acc = 0;
      for (const sg of segments) {
        const len = sg.end - sg.start;
        if (x <= acc + len + 1e-9) return { t: sg.start + (x - acc), segEnd: sg.end };
        acc += len;
      }
      const last = segments[segments.length - 1];
      return { t: last.end, segEnd: last.end };
    };
    const ws = weights(words);
    const sum = ws.reduce((a, b) => a + b, 0);
    let pos = 0;
    return words.map((w, i) => {
      const a = pos, b = pos + ws[i] / sum * total;
      pos = b;
      const s0 = toGlobal(a + 1e-6);
      const e0 = toGlobal(b);
      return { text: w, start: round3(s0.t), end: round3(Math.min(e0.t, s0.segEnd)) };
    });
  }
  function chunkWords(words, maxWords) {
    const out = [];
    let cur = [];
    for (const w of words) {
      cur.push(w);
      if (cur.length >= maxWords || /[.!?;:]$/.test(w.text)) {
        out.push(cur);
        cur = [];
      }
    }
    if (cur.length) out.push(cur);
    return out;
  }

  // src/subtitles/srt.ts
  function parseSrt(text) {
    const toS = (t) => {
      const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(t);
      return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, "0").slice(0, 3)) / 1e3 : 0;
    };
    return text.replace(/\r/g, "").split(/\n\n+/).map((b) => {
      const lines = b.trim().split("\n");
      const i = lines.findIndex((l) => l.includes("-->"));
      if (i < 0) return null;
      const [a, z] = lines[i].split("-->");
      return { start: toS(a), end: toS(z), text: lines.slice(i + 1).join("\n").replace(/<[^>]+>/g, "").trim() };
    }).filter((x) => !!x && !!x.text && x.end > x.start);
  }
  function exportSrt(p) {
    const starts = sceneStarts(p);
    const fmt = (t) => {
      const ms = Math.round(t * 1e3);
      const h = Math.floor(ms / 36e5), m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1e3).padStart(3, "0")}`;
    };
    const items2 = [];
    p.scenes.forEach((sc, i) => sc.clips.forEach((c) => {
      if (c.type === "subtitle") items2.push({ s: starts[i] + c.start, e: starts[i] + c.start + c.duration, t: c.text });
    }));
    items2.sort((a, b) => a.s - b.s);
    return items2.map((it, i) => `${i + 1}
${fmt(it.s)} --> ${fmt(it.e)}
${it.t}
`).join("\n");
  }

  // src/store/media.ts
  function audioTrack(p, role) {
    const t = p.tracks.find((x) => x.kind === "audio" && x.role === role && !x.locked);
    if (t) return t.id;
    const nt = createTrack("audio", p.tracks.filter((x) => x.kind === "audio" && x.role === role).length + 1, role);
    p.tracks.push(nt);
    return nt.id;
  }
  function addMediaToTimeline(assetId, role = "music", at) {
    const s = getState();
    const asset = s.project.assets.find((a) => a.id === assetId);
    if (!asset || asset.kind === "image") return null;
    let id = "";
    commit(asset.kind === "video" ? "Adicionar v\xEDdeo" : "Adicionar \xE1udio", (p) => {
      const t = at ?? s.time;
      const { scene, start, index } = sceneAt(p, t);
      const local = Math.max(0, Math.min(t - start, scene.duration - 0.2));
      const st = local < 0.05 ? 0 : round3(local);
      const srcDur = asset.duration || 5;
      if (asset.kind === "video") {
        const c = createVideoClip(ensureTrack(p, "video"), asset, st, round3(Math.min(srcDur, scene.duration - st)));
        scene.clips.push(c);
        id = c.id;
      } else {
        const remaining = totalDuration(p) - sceneStarts(p)[index] - st;
        const c = createAudioClip(audioTrack(p, role), asset, st, round3(Math.max(0.1, Math.min(srcDur, remaining))));
        if (role === "music") {
          c.fadeIn = 0.5;
          c.fadeOut = Math.min(1.5, c.duration / 4);
          c.volume = 80;
        }
        scene.clips.push(c);
        id = c.id;
      }
    });
    if (id) select({ clipId: id });
    return id;
  }
  function captionPosition(p) {
    const { width: W, height: H } = p.settings;
    return Math.round(H > W ? H * 0.2 : H * 0.34);
  }
  async function generateCaptions(o) {
    const s = getState();
    const p = s.project;
    const words = o.text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    if (!words.length) {
      toast("Escreva o texto das legendas.");
      return 0;
    }
    let segments;
    let rangeStart, rangeEnd;
    if (o.audioClipId) {
      const f = findClip(p, o.audioClipId);
      if (!f || f.clip.type !== "audio") {
        toast("Clipe de \xE1udio n\xE3o encontrado.");
        return 0;
      }
      const asset = p.assets.find((a) => a.id === f.clip.assetId);
      const g0 = f.sceneStart + f.clip.start;
      rangeStart = g0;
      rangeEnd = g0 + f.clip.duration;
      try {
        const info = await host.detectSpeech(s.assetsDir, asset.file);
        const trimIn = f.clip.trimIn;
        segments = info.speech.map((x) => ({ start: x.start - trimIn + g0, end: x.end - trimIn + g0 })).map((x) => ({ start: Math.max(rangeStart, x.start), end: Math.min(rangeEnd, x.end) })).filter((x) => x.end - x.start > 0.05);
        if (!segments.length) segments = [{ start: rangeStart, end: rangeEnd }];
      } catch (e) {
        toast("N\xE3o foi poss\xEDvel analisar o \xE1udio; tempos distribu\xEDdos uniformemente. " + e.message, "error");
        segments = [{ start: rangeStart, end: rangeEnd }];
      }
    } else {
      rangeStart = o.start ?? 0;
      rangeEnd = o.end ?? totalDuration(p);
      segments = [{ start: rangeStart, end: rangeEnd }];
    }
    const timed = timeWords(words, segments);
    const chunks2 = chunkWords(timed, o.wordsPerCaption || 4);
    const style = CAPTION_STYLES.find((x) => x.id === (o.styleId || "shorts")) || CAPTION_STYLES[2];
    let created = 0;
    commit("Gerar legendas", (pr) => {
      const track = ensureTrack(pr, "subtitle");
      const starts = sceneStarts(pr);
      if (o.replace) for (const sc of pr.scenes) sc.clips = sc.clips.filter((c) => !(c.type === "subtitle" && starts[pr.scenes.indexOf(sc)] + c.start >= rangeStart - 1e-6 && starts[pr.scenes.indexOf(sc)] + c.start < rangeEnd));
      chunks2.forEach((ch, i) => {
        const gs = ch[0].start;
        const next = chunks2[i + 1]?.[0].start;
        let ge = ch[ch.length - 1].end;
        if (next != null && next - ge < 0.35) ge = next;
        const { scene, index } = sceneAt(pr, gs + 1e-6);
        const ls = round3(gs - starts[index]);
        const dur = round3(Math.max(0.2, Math.min(ge - gs, scene.duration - ls)));
        if (dur < 0.1) return;
        const c = createSubtitleClip(track, ls, dur, ch.map((w) => w.text).join(" "), style.style, style.id);
        c.captionAnim = style.anim;
        c.highlightColor = style.highlight;
        c.transform.y = captionPosition(pr);
        c.words = ch.map((w) => ({ text: w.text, start: round3(Math.max(0, w.start - gs)), end: round3(Math.min(dur, w.end - gs)) }));
        scene.clips.push(c);
        created++;
      });
    });
    toast(`${created} legenda(s) criada(s)`, "success");
    return created;
  }
  function addCaption(text = "Legenda", duration = 2) {
    const s = getState();
    let id = "";
    commit("Adicionar legenda", (p) => {
      const { scene, start } = sceneAt(p, s.time);
      const st = round3(Math.max(0, Math.min(s.time - start, scene.duration - 0.3)));
      const style = CAPTION_STYLES.find((x) => x.id === "shorts");
      const c = createSubtitleClip(ensureTrack(p, "subtitle"), st, round3(Math.min(duration, scene.duration - st)), text, style.style, style.id);
      c.transform.y = captionPosition(p);
      c.highlightColor = style.highlight;
      c.captionAnim = style.anim;
      scene.clips.push(c);
      id = c.id;
    });
    select({ clipId: id });
  }
  function applyCaptionStyle(clipIds, styleId) {
    const style = CAPTION_STYLES.find((x) => x.id === styleId);
    if (!style) return;
    commit("Estilo de legenda", (p) => {
      for (const id of clipIds) {
        const c = findClip(p, id)?.clip;
        if (!c || c.type !== "subtitle") continue;
        c.style = { ...c.style, ...style.style };
        c.captionStyle = style.id;
        c.captionAnim = style.anim;
        c.highlightColor = style.highlight;
      }
    });
  }
  function importSrt(text) {
    const items2 = parseSrt(text);
    if (!items2.length) {
      toast("Arquivo SRT sem legendas v\xE1lidas.", "error");
      return 0;
    }
    let n = 0;
    commit("Importar SRT", (p) => {
      const track = ensureTrack(p, "subtitle");
      const starts = sceneStarts(p);
      const total = totalDuration(p);
      const style = CAPTION_STYLES.find((x) => x.id === "classico");
      for (const it of items2) {
        if (it.start >= total) continue;
        const { scene, index } = sceneAt(p, it.start + 1e-6);
        const ls = round3(it.start - starts[index]);
        const dur = round3(Math.min(it.end - it.start, scene.duration - ls));
        if (dur < 0.1) continue;
        const c = createSubtitleClip(track, ls, dur, it.text, style.style, style.id);
        c.captionAnim = "none";
        c.transform.y = captionPosition(p);
        scene.clips.push(c);
        n++;
      }
    });
    toast(`${n} legenda(s) importada(s) do SRT`, "success");
    return n;
  }
  async function generateVoice(o) {
    const s = getState();
    try {
      const r = await host.ttsSynthesize({ assetsDir: s.assetsDir, text: o.text, voice: o.voice, rate: o.rate, pitch: o.pitch, volume: o.volume });
      const meta = await probeMedia(host.assetUrl(s.assetsDir, r.file), "audio");
      const asset = { id: uid("ast_"), name: "Narra\xE7\xE3o \u2014 " + o.text.slice(0, 30), file: r.file, kind: "audio", mime: "audio/wav", size: r.size, folder: "", source: "tts:" + r.engine, ...meta };
      commit("Adicionar narra\xE7\xE3o", (p) => {
        p.assets.push(asset);
      });
      const clipId = addMediaToTimeline(asset.id, "voice");
      if (clipId && o.withCaptions) await generateCaptions({ text: o.text, audioClipId: clipId, styleId: o.captionStyle || "shorts" });
      return clipId;
    } catch (e) {
      toast("Narra\xE7\xE3o: " + e.message, "error", 8e3);
      return null;
    }
  }
  var recorder = null;
  var chunks = [];
  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.start(250);
      return true;
    } catch (e) {
      toast("Microfone indispon\xEDvel: " + e.message, "error", 6e3);
      return false;
    }
  }
  async function stopRecording() {
    if (!recorder) return null;
    const r = recorder;
    await new Promise((res) => {
      r.onstop = () => res();
      r.stop();
    });
    r.stream.getTracks().forEach((t) => t.stop());
    recorder = null;
    const type = r.mimeType || "audio/webm";
    const ext = type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : "weba";
    const file = new File(chunks, `gravacao-${(/* @__PURE__ */ new Date()).toISOString().slice(11, 19).replace(/:/g, "")}.${ext}`, { type });
    const added = await importFiles([file]);
    if (!added.length) return null;
    return addMediaToTimeline(added[0].id, "voice");
  }

  // src/audio/mix.ts
  function audioEvents(p) {
    const starts = sceneStarts(p);
    const out = [];
    p.scenes.forEach((s, si) => {
      for (const c of s.clips) {
        const track = p.tracks.find((t) => t.id === c.trackId);
        if (!track) continue;
        if (c.type === "audio") {
          if (c.muted || track.muted) continue;
          const tv = (track.volume ?? 100) / 100;
          const clip = c;
          out.push({
            clipId: c.id,
            assetId: c.assetId,
            globalStart: starts[si] + c.start,
            duration: c.duration,
            offset: c.trimIn,
            rate: 1,
            gain: (lt) => {
              let g = valueAt(clip, "volume", lt) / 100 * tv;
              if (clip.fadeIn > 0 && lt < clip.fadeIn) g *= Math.max(0, lt / clip.fadeIn);
              if (clip.fadeOut > 0 && lt > clip.duration - clip.fadeOut) g *= Math.max(0, (clip.duration - lt) / clip.fadeOut);
              return Math.max(0, g);
            }
          });
        } else if (c.type === "video") {
          const asset = p.assets.find((a) => a.id === c.assetId);
          if (c.muted || c.reverse || asset?.hasAudio === false) continue;
          const clip = c;
          out.push({
            clipId: c.id,
            assetId: c.assetId,
            globalStart: starts[si] + c.start,
            duration: c.duration,
            offset: c.trimIn,
            rate: c.speed,
            gain: (lt) => Math.max(0, valueAt(clip, "volume", lt) / 100)
          });
        }
      }
    });
    return out;
  }
  function gainCurve(ev, fromLt, toLt, rate = 60) {
    const n = Math.max(2, Math.ceil((toLt - fromLt) * rate) + 1);
    const arr = new Float32Array(n);
    for (let i = 0; i < n; i++) arr[i] = ev.gain(fromLt + (toLt - fromLt) * i / (n - 1));
    return arr;
  }

  // src/audio/engine.ts
  var ctx = null;
  var cache2 = /* @__PURE__ */ new Map();
  var listeners3 = /* @__PURE__ */ new Set();
  var playing = null;
  function onAudioLoaded(l) {
    listeners3.add(l);
    return () => {
      listeners3.delete(l);
    };
  }
  function audioContext() {
    if (!ctx) ctx = new AudioContext({ latencyHint: "interactive" });
    return ctx;
  }
  var PEAKS_PER_SEC = 100;
  function computePeaks(buf) {
    const n = Math.ceil(buf.duration * PEAKS_PER_SEC);
    const out = new Float32Array(n);
    const step = buf.sampleRate / PEAKS_PER_SEC;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        let m = 0;
        const a = Math.floor(i * step), b = Math.min(d.length, Math.floor((i + 1) * step));
        for (let j = a; j < b; j += 4) {
          const v = Math.abs(d[j]);
          if (v > m) m = v;
        }
        if (m > out[i]) out[i] = m;
      }
    }
    return out;
  }
  function loadAudio(url) {
    let e = cache2.get(url);
    if (e) return e;
    const entry = { buffer: null, peaks: null, failed: false, promise: Promise.resolve(null) };
    entry.promise = (async () => {
      try {
        const data = await (await fetch(url)).arrayBuffer();
        const buf = await audioContext().decodeAudioData(data);
        entry.buffer = buf;
        entry.peaks = computePeaks(buf);
        return buf;
      } catch {
        entry.failed = true;
        return null;
      } finally {
        listeners3.forEach((l) => l());
      }
    })();
    cache2.set(url, entry);
    return entry;
  }
  function assetAudioUrl(assetsDir, a) {
    return host.assetUrl(assetsDir, a.file);
  }
  function peaksFor(assetsDir, a) {
    return loadAudio(assetAudioUrl(assetsDir, a)).peaks;
  }
  async function preloadProjectAudio(p, assetsDir) {
    const ids = new Set(audioEvents(p).map((e) => e.assetId));
    const list = p.assets.filter((a) => ids.has(a.id));
    return Promise.all(list.map((a) => loadAudio(assetAudioUrl(assetsDir, a)).promise));
  }
  function schedule(c, ev, buf, from, when0, dest) {
    const end = ev.globalStart + ev.duration;
    if (end <= from) return null;
    const startLt = Math.max(0, from - ev.globalStart);
    const offset = ev.offset + startLt * ev.rate;
    if (offset >= buf.duration) return null;
    const dur = Math.min(ev.duration - startLt, (buf.duration - offset) / ev.rate);
    if (dur <= 1e-3) return null;
    const when = when0 + Math.max(0, ev.globalStart - from);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = ev.rate;
    const g = c.createGain();
    g.gain.setValueAtTime(ev.gain(startLt), when);
    if (dur > 0.02) g.gain.setValueCurveAtTime(gainCurve(ev, startLt, startLt + dur), when, dur);
    src.connect(g).connect(dest);
    src.start(when, offset, dur);
    return src;
  }
  async function startPlayback(p, assetsDir, from) {
    stopPlayback();
    const c = audioContext();
    if (c.state === "suspended") await c.resume().catch(() => {
    });
    const events = audioEvents(p);
    const sources = [];
    const when0 = c.currentTime + 0.05;
    for (const ev of events) {
      const a = p.assets.find((x) => x.id === ev.assetId);
      if (!a) continue;
      const e = loadAudio(assetAudioUrl(assetsDir, a));
      if (!e.buffer) continue;
      const s = schedule(c, ev, e.buffer, from, when0, c.destination);
      if (s) sources.push(s);
    }
    playing = { sources, ctxStart: when0, from };
    return { now: () => from + Math.max(0, c.currentTime - when0) };
  }
  function stopPlayback() {
    if (!playing) return;
    for (const s of playing.sources) {
      try {
        s.stop();
      } catch {
      }
    }
    playing = null;
  }
  async function renderMixdown(p, assetsDir, duration, sampleRate = 48e3) {
    const events = audioEvents(p);
    if (!events.length) return null;
    await preloadProjectAudio(p, assetsDir);
    const oc = new OfflineAudioContext(2, Math.max(1, Math.ceil(duration * sampleRate)), sampleRate);
    let n = 0;
    for (const ev of events) {
      const a = p.assets.find((x) => x.id === ev.assetId);
      if (!a) continue;
      const e = loadAudio(assetAudioUrl(assetsDir, a));
      if (!e.buffer) continue;
      if (schedule(oc, ev, e.buffer, 0, 0, oc.destination)) n++;
    }
    if (!n) return null;
    return oc.startRendering();
  }

  // src/engine/media.ts
  function createVideo(url, onSeeked) {
    const el = document.createElement("video");
    el.muted = true;
    el.playsInline = true;
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    const e = { el, ready: false, failed: false, lastUsed: 0, seeking: null };
    el.addEventListener("loadeddata", () => {
      el.width = el.videoWidth;
      el.height = el.videoHeight;
      e.ready = true;
      notifyAssetChange();
    });
    el.addEventListener("error", () => {
      e.failed = true;
      notifyAssetChange();
    });
    el.addEventListener("seeked", () => {
      e.seeking = null;
      onSeeked?.();
    });
    el.src = url;
    return e;
  }
  var preview = /* @__PURE__ */ new Map();
  function previewEntry(url) {
    let e = preview.get(url);
    if (!e) {
      e = createVideo(url, notifyAssetChange);
      preview.set(url, e);
    }
    return e;
  }
  function getVideoFrameGetter(assets, assetsDir, playing2) {
    if (!assetsDir) return void 0;
    return (clip, src) => {
      const a = assets.find((x) => x.id === clip.assetId);
      if (!a) return null;
      const e = previewEntry(host.assetUrl(assetsDir, a.file));
      e.lastUsed = performance.now();
      if (!e.ready) return null;
      const el = e.el;
      const target = Math.min(src, Math.max(0, (el.duration || src) - 0.01));
      if (playing2 && !clip.reverse) {
        if (el.playbackRate !== clip.speed) el.playbackRate = clip.speed;
        if (el.paused) {
          el.currentTime = target;
          el.play().catch(() => {
          });
        } else if (Math.abs(el.currentTime - target) > 0.25) el.currentTime = target;
      } else {
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - target) > 0.01 && e.seeking !== target) {
          e.seeking = target;
          el.currentTime = target;
        }
      }
      return el;
    };
  }
  function pauseIdleVideos(force = false) {
    const now = performance.now();
    for (const e of preview.values()) if (!e.el.paused && (force || now - e.lastUsed > 250)) e.el.pause();
  }
  setInterval(() => pauseIdleVideos(false), 300);
  function seekExact(e, t) {
    return new Promise((resolve) => {
      const el = e.el;
      const target = Math.min(t, Math.max(0, (el.duration || t) - 1e-3));
      if (Math.abs(el.currentTime - target) < 5e-4 && el.readyState >= 2) return resolve();
      const done = () => {
        el.removeEventListener("seeked", done);
        resolve();
      };
      el.addEventListener("seeked", done);
      el.currentTime = target;
      setTimeout(done, 3e3);
    });
  }
  async function createExportVideoSource(p, assetsDir) {
    const entries = /* @__PURE__ */ new Map();
    const clips = [];
    p.scenes.forEach((s, si) => s.clips.forEach((c) => {
      if (c.type === "video") clips.push({ clip: c, sceneIndex: si });
    }));
    for (const { clip } of clips) {
      const a = p.assets.find((x) => x.id === clip.assetId);
      if (!a) continue;
      const e = createVideo(host.assetUrl(assetsDir, a.file));
      entries.set(clip.id, e);
    }
    await Promise.all([...entries.values()].map((e) => new Promise((r) => {
      if (e.ready || e.failed) return r();
      const t = setInterval(() => {
        if (e.ready || e.failed) {
          clearInterval(t);
          r();
        }
      }, 30);
    })));
    const failed = clips.filter(({ clip }) => entries.get(clip.id)?.failed).map(({ clip }) => clip.name);
    const starts = sceneStarts(p);
    const srcTime = (c, lt) => Math.max(0, c.reverse ? c.trimIn + (c.duration - lt) * c.speed : c.trimIn + lt * c.speed);
    return {
      failed,
      async prepare(t) {
        const { index, start, scene } = sceneAt(p, t);
        const jobs2 = [];
        const want = (si, lt) => {
          for (const { clip, sceneIndex } of clips) {
            if (sceneIndex !== si || lt < clip.start - 1e-9 || lt >= clip.start + clip.duration - 1e-9) continue;
            const e = entries.get(clip.id);
            if (e?.ready) jobs2.push(seekExact(e, srcTime(clip, lt - clip.start)));
          }
        };
        want(index, t - start);
        if (index > 0 && scene.transition.type !== "none" && t - start < scene.transition.duration) want(index - 1, p.scenes[index - 1].duration - 1e-4);
        void starts;
        await Promise.all(jobs2);
      },
      getter: ((clip) => {
        const e = entries.get(clip.id);
        return e?.ready ? e.el : null;
      }),
      dispose() {
        for (const e of entries.values()) {
          e.el.removeAttribute("src");
          e.el.load();
        }
      }
    };
  }

  // src/store/actions.ts
  async function loadIntoEditor(project, path, assetsDir, dirty = false) {
    stop();
    setState({
      project,
      projectPath: path,
      assetsDir,
      dirty,
      savedAt: path && !dirty ? Date.now() : null,
      selection: { clipId: null, sceneId: project.scenes[0]?.id || null, assetId: null, cameraSceneId: null, trackId: null, key: null },
      time: 0,
      modal: null
    });
    resetHistory();
    host.setDirty(dirty);
    preloadProjectAudio(project, assetsDir).catch(() => {
    });
  }
  async function newProject(presetId = "tiktok", fps = 30, name = "Projeto sem t\xEDtulo") {
    const { assetsDir } = await host.newWorkspace();
    const p = createProject(presetId, fps);
    p.name = name;
    await loadIntoEditor(p, null, assetsDir);
    await host.clearRecovery();
  }
  async function save() {
    const s = getState();
    if (!s.projectPath) return saveAs();
    return saveTo(s.projectPath);
  }
  async function saveAs() {
    const s = getState();
    if (!host.nativeDialogs) {
      setState({ modal: { kind: "saveAs" } });
      return false;
    }
    const path = await host.pickSavePath(s.project.name);
    if (!path) return false;
    return saveTo(path);
  }
  async function saveTo(path, silent = false) {
    const s = getState();
    try {
      const name = path.split(/[\\/]/).pop().replace(/\.rafa$/i, "");
      const json = { ...s.project, name: s.projectPath === path ? s.project.name : name };
      const r = await host.saveProject(path, json, s.assetsDir);
      const still = getState().project === s.project;
      setState({
        projectPath: r.path,
        assetsDir: r.assetsDir,
        savedAt: Date.now(),
        project: still ? { ...getState().project, name: json.name, savedAt: r.savedAt } : getState().project,
        dirty: !still,
        modal: getState().modal?.kind === "saveAs" ? null : getState().modal
      });
      host.setDirty(!still);
      await host.clearRecovery();
      if (!silent) toast("Projeto salvo em " + r.path, "success");
      return true;
    } catch (e) {
      toast("Erro ao salvar: " + e.message, "error", 6e3);
      return false;
    }
  }
  async function openPath(path) {
    try {
      const r = await host.openProject(path);
      await loadIntoEditor(normalizeProject(r.project), r.path, r.assetsDir);
      toast("Projeto aberto: " + r.project.name, "success");
      if (r.missing.length) toast("Arquivos n\xE3o encontrados: " + r.missing.join(", "), "error", 8e3);
    } catch (e) {
      toast("Erro ao abrir: " + e.message, "error", 6e3);
    }
  }
  async function openProjectDialog() {
    if (!host.nativeDialogs) {
      setState({ modal: { kind: "open" } });
      return;
    }
    const p = await host.pickOpenPath();
    if (p) await openPath(p);
  }
  async function restoreRecovery(data) {
    await loadIntoEditor(normalizeProject(data.json), data.path, data.assetsDir, true);
    toast("Projeto recuperado. Salve para manter as altera\xE7\xF5es.", "success");
  }
  async function autosaveTick() {
    const s = getState();
    if (!s.dirty || !s.ready || Date.now() - s.lastChangeAt < 1200 || s.playing) return;
    try {
      if (s.projectPath) await saveTo(s.projectPath, true);
      else {
        await host.writeRecovery({ json: s.project, path: null, assetsDir: s.assetsDir });
      }
    } catch (e) {
      console.warn("autosave", e);
    }
  }
  function setProjectSettings(presetId, fps) {
    const pr = FORMAT_PRESETS.find((f) => f.id === presetId);
    commit("Formato", (p) => {
      if (pr) {
        p.settings.presetId = pr.id;
        p.settings.width = pr.width;
        p.settings.height = pr.height;
      }
      if (fps) p.settings.fps = fps;
    });
  }
  var raf = 0;
  function play() {
    const s = getState();
    if (s.playing) return;
    const total = totalDuration(s.project);
    const from = s.time >= total - 1e-3 ? 0 : s.time;
    const t0 = performance.now();
    let clock = null;
    setState({ playing: true, time: from });
    startPlayback(s.project, s.assetsDir, from).then((c) => {
      if (getState().playing) clock = c.now;
    }).catch(() => {
    });
    const step = () => {
      const st = getState();
      if (!st.playing) return;
      const t = clock ? clock() : from + (performance.now() - t0) / 1e3;
      const tot = totalDuration(st.project);
      if (t >= tot) {
        stop();
        setState({ time: tot });
        return;
      }
      setState({ time: t });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function stop() {
    cancelAnimationFrame(raf);
    stopPlayback();
    pauseIdleVideos(true);
    if (getState().playing) setState({ playing: false });
  }
  function togglePlay() {
    getState().playing ? stop() : play();
  }
  function seek(t) {
    const s = getState();
    const fps = s.project.settings.fps;
    const tot = totalDuration(s.project);
    const snapped = Math.round(Math.min(tot, Math.max(0, t)) * fps) / fps;
    setState({ time: snapped });
  }
  function stepFrames(n) {
    stop();
    seek(getState().time + n / getState().project.settings.fps);
  }
  async function importFiles(files, folder = "") {
    const s = getState();
    let ok = 0;
    const added = [];
    for (const f of files) {
      if (/\.srt$/i.test(f.name)) {
        importSrt(await f.text());
        continue;
      }
      const k = assetKindFromName(f.name);
      if (!k) {
        toast(`Formato n\xE3o suportado: ${f.name}`, "error");
        continue;
      }
      try {
        const dir = getState().assetsDir;
        const bytes = await f.arrayBuffer();
        let r = await host.importAsset(dir, f.name, bytes);
        let meta = k.needsConversion ? {} : await probeMedia(host.assetUrl(dir, r.file), k.kind);
        const unreadable = k.kind !== "image" && !meta.duration;
        if (k.needsConversion || unreadable) {
          toast(`Convertendo ${f.name} com FFmpeg\u2026`);
          r = await host.convertAsset(dir, r.file, k.kind === "video" ? "video" : "audio");
          meta = await probeMedia(host.assetUrl(dir, r.file), k.kind);
          if (!meta.duration) throw new Error("arquivo n\xE3o p\xF4de ser lido mesmo ap\xF3s convers\xE3o");
        }
        added.push({ id: uid("ast_"), name: f.name, file: r.file, kind: k.kind, mime: k.needsConversion || unreadable ? k.kind === "video" ? "video/mp4" : "audio/wav" : k.mime, size: r.size, folder, source: "import", ...meta });
        ok++;
      } catch (e) {
        toast(`Falha ao importar ${f.name}: ${e.message}`, "error", 7e3);
      }
    }
    if (added.length) {
      commit("Importar assets", (p) => {
        p.assets.push(...added);
      });
      setState({ selection: { ...getState().selection, assetId: added[added.length - 1].id } });
      if (s.panel !== "assets") setState({ panel: "assets" });
      toast(`${ok} asset(s) importado(s)`, "success");
    }
    return added;
  }
  function ensureTrack(p, kind) {
    const t = p.tracks.find((x) => x.kind === kind && !x.locked);
    if (t) return t.id;
    const nt = createTrack(kind, p.tracks.filter((x) => x.kind === kind).length + 1);
    p.tracks.push(nt);
    return nt.id;
  }
  function addImageToTimeline(assetId) {
    const s = getState();
    const asset = s.project.assets.find((a) => a.id === assetId);
    if (!asset || asset.kind !== "image") return;
    let newId = "";
    commit("Adicionar imagem", (p) => {
      const { scene, start } = sceneAt(p, s.time);
      const local = Math.max(0, Math.min(s.time - start, scene.duration - 0.5));
      const startAt = local < 0.05 ? 0 : round3(local);
      const c = createImageClip(ensureTrack(p, "image"), asset, startAt, round3(scene.duration - startAt));
      scene.clips.push(c);
      newId = c.id;
    });
    select({ clipId: newId });
  }
  function addText(presetId = "titulo", text = "Seu texto aqui") {
    const s = getState();
    const preset = TEXT_STYLE_PRESETS.find((x) => x.id === presetId);
    let newId = "";
    commit("Adicionar texto", (p) => {
      const { scene, start } = sceneAt(p, s.time);
      const local = Math.max(0, Math.min(s.time - start, scene.duration - 0.5));
      const startAt = local < 0.05 ? 0 : round3(local);
      const dur = round3(Math.min(3, scene.duration - startAt));
      const c = createTextClip(ensureTrack(p, "text"), startAt, dur, text, preset?.style);
      if (presetId === "shorts") c.transform.y = Math.round(p.settings.height * 0.22);
      scene.clips.push(c);
      newId = c.id;
    });
    select({ clipId: newId });
  }
  function addTrack(kind) {
    commit("Nova faixa", (p) => {
      const t = createTrack(kind, p.tracks.filter((x) => x.kind === kind).length + 1);
      if (kind === "audio") p.tracks.push(t);
      else p.tracks.unshift(t);
    });
  }
  function select(sel) {
    const s = getState();
    const next = { ...s.selection, ...sel };
    if (sel.clipId) {
      next.cameraSceneId = null;
      next.trackId = null;
    }
    if (sel.cameraSceneId) {
      next.clipId = null;
      next.trackId = null;
      next.sceneId = sel.cameraSceneId;
    }
    if (sel.trackId) {
      next.clipId = null;
      next.cameraSceneId = null;
    }
    if (sel.clipId !== void 0 || sel.cameraSceneId !== void 0) {
      if (!("key" in sel)) next.key = null;
    }
    if (sel.clipId) {
      const f = findClip(s.project, sel.clipId);
      if (f) next.sceneId = f.scene.id;
    }
    setState({ selection: next });
  }
  function deleteSelection() {
    const s = getState();
    if (s.selection.key) {
      deleteSelectedKeys();
      return;
    }
    if (s.selection.clipId) {
      const id = s.selection.clipId;
      commit("Excluir clipe", (p) => {
        deleteClip(p, id);
      });
      select({ clipId: null });
      return;
    }
    if (s.panel === "assets" && s.selection.assetId) return requestDeleteAsset(s.selection.assetId);
    if (s.panel === "scenes" && s.selection.sceneId) return requestDeleteScene(s.selection.sceneId);
  }
  function duplicateSelection() {
    const s = getState();
    if (s.selection.key) {
      duplicateSelectedKeys();
      return;
    }
    if (s.selection.trackId) {
      duplicateTrack(s.selection.trackId);
      return;
    }
    if (s.selection.clipId) {
      let id = null;
      commit("Duplicar clipe", (p) => {
        id = duplicateClip(p, s.selection.clipId);
      });
      if (id) select({ clipId: id });
    } else if (s.selection.sceneId) {
      let sid = "";
      commit("Duplicar cena", (p) => {
        sid = duplicateScene(p, s.selection.sceneId)?.id || "";
      });
      select({ sceneId: sid });
    }
  }
  function splitAtPlayhead() {
    const s = getState();
    const clipId = s.selection.clipId;
    if (!clipId) {
      toast("Selecione um clipe para cortar.");
      return;
    }
    const f = findClip(s.project, clipId);
    const lt = f ? s.time - f.sceneStart - f.clip.start : -1;
    if (!f || lt < 0.1 || f.clip.duration - lt < 0.1) {
      toast("Posicione o cursor dentro do clipe selecionado para cortar.");
      return;
    }
    let newId = null;
    commit("Cortar clipe", (p) => {
      newId = splitClip(p, clipId, s.time);
    });
    if (newId) select({ clipId: newId });
  }
  function requestDeleteScene(sceneId) {
    const s = getState();
    if (s.project.scenes.length <= 1) {
      toast("O projeto precisa ter pelo menos uma cena.");
      return;
    }
    commit("Excluir cena", (p) => {
      deleteScene(p, sceneId);
    });
    const st = getState();
    select({ sceneId: st.project.scenes[0].id, clipId: null });
    seek(Math.min(st.time, totalDuration(st.project)));
  }
  function requestDeleteAsset(assetId) {
    const s = getState();
    const a = s.project.assets.find((x) => x.id === assetId);
    if (!a) return;
    const uses = s.project.scenes.reduce((n, sc) => n + sc.clips.filter((c) => c.type === "image" && c.assetId === assetId).length, 0);
    const doIt = () => {
      commit("Excluir asset", (p) => {
        p.assets = p.assets.filter((x) => x.id !== assetId);
        for (const sc of p.scenes) sc.clips = sc.clips.filter((c) => !(c.type === "image" && c.assetId === assetId));
      });
      select({ assetId: null, clipId: null });
    };
    if (uses) setState({ modal: { kind: "confirm", title: "Excluir asset", message: `"${a.name}" est\xE1 em ${uses} clipe(s) da timeline. Excluir o asset tamb\xE9m remove esses clipes.`, confirmLabel: "Excluir", onConfirm: doIt } });
    else doIt();
  }
  function addSceneAfterSelected() {
    const s = getState();
    const idx = Math.max(0, s.project.scenes.findIndex((x) => x.id === s.selection.sceneId));
    let id = "";
    commit("Nova cena", (p2) => {
      id = addScene(p2, idx).id;
    });
    select({ sceneId: id, clipId: null });
    const p = getState().project;
    seek(sceneStarts(p)[p.scenes.findIndex((x) => x.id === id)]);
  }
  function doUndo() {
    const l = undo();
    if (l) toast("Desfeito: " + l);
  }
  function doRedo() {
    const l = redo();
    if (l) toast("Refeito: " + l);
  }

  // src/ui/Inspector.tsx
  var import_react3 = __toESM(require_react());

  // src/ui/controls.tsx
  var import_react2 = __toESM(require_react());

  // src/ui/icons.tsx
  var import_jsx_runtime = __toESM(require_jsx_runtime());
  var P = {
    play: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 4.5v15l12-7.5z", fill: "currentColor", stroke: "none" }),
    pause: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "6", y: "4.5", width: "4", height: "15", rx: "1", fill: "currentColor", stroke: "none" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "4.5", width: "4", height: "15", rx: "1", fill: "currentColor", stroke: "none" })
    ] }),
    toStart: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M18 5v14L8 12z", fill: "currentColor", stroke: "none" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 5v14" })
    ] }),
    toEnd: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 5v14l10-7z", fill: "currentColor", stroke: "none" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M18 5v14" })
    ] }),
    scenes: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 9h18M8 5v4M13 5v4M18 5v4" })
    ] }),
    image: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "9", cy: "10", r: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m21 16-5-5-9 9" })
    ] }),
    video: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "6", width: "13", height: "12", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m16 10 5-3v10l-5-3" })
    ] }),
    audio: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9 18V6l11-2v12" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "18", r: "3" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "17", cy: "16", r: "3" })
    ] }),
    text: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 6V4h14v2M12 4v16M9 20h6" }) }),
    cpu: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "6", y: "6", width: "12", height: "12", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" })
    ] }),
    save: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 3h11l3 3v15H5z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 3v5h7V3M8 21v-7h8v7" })
    ] }),
    open: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H7l-4 9z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 19 7 10h16l-4 9z" })
    ] }),
    newFile: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 3h8l5 5v13H6z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M14 3v5h5M12 11v6M9 14h6" })
    ] }),
    export: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3v12M7 8l5-5 5 5" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" })
    ] }),
    undo: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9 14 4 9l5-5" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 9h11a5 5 0 0 1 0 10h-3" })
    ] }),
    redo: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m15 14 5-5-5-5" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20 9H9a5 5 0 0 0 0 10h3" })
    ] }),
    plus: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 5v14M5 12h14" }),
    copy: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "8", y: "8", width: "12", height: "12", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" })
    ] }),
    trash: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" }) }),
    scissors: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "6", r: "3" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "18", r: "3" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" })
    ] }),
    diamond: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3 21 12 12 21 3 12z" }),
    diamondFill: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3 21 12 12 21 3 12z", fill: "currentColor" }),
    up: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m6 15 6-6 6 6" }),
    down: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m6 9 6 6 6-6" }),
    left: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m15 6-6 6 6 6" }),
    right: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m9 6 6 6-6 6" }),
    eye: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "3" })
    ] }),
    eyeOff: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6" }) }),
    lock: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "5", y: "11", width: "14", height: "10", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 11V7a4 4 0 0 1 8 0v4" })
    ] }),
    unlock: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "5", y: "11", width: "14", height: "10", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 11V7a4 4 0 0 1 7.5-2" })
    ] }),
    upload: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 15V3M7 8l5-5 5 5" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" })
    ] }),
    folder: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }),
    close: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 6l12 12M18 6 6 18" }),
    zoomIn: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "11", cy: "11", r: "7" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m20 20-4-4M11 8v6M8 11h6" })
    ] }),
    zoomOut: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "11", cy: "11", r: "7" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m20 20-4-4M8 11h6" })
    ] }),
    check: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m5 12 5 5 9-10" }),
    magnet: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 3v8a6 6 0 0 0 12 0V3" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 7h4M14 7h4" })
    ] }),
    layers: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m12 3 9 5-9 5-9-5z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m3 13 9 5 9-5" })
    ] }),
    reveal: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" }) }),
    alignL: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 3v18" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "7", y: "6", width: "12", height: "4", rx: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "7", y: "14", width: "7", height: "4", rx: "1" })
    ] }),
    alignCH: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3v18" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "5", y: "6", width: "14", height: "4", rx: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "8", y: "14", width: "8", height: "4", rx: "1" })
    ] }),
    alignR: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20 3v18" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "5", y: "6", width: "12", height: "4", rx: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "10", y: "14", width: "7", height: "4", rx: "1" })
    ] }),
    alignT: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 4h18" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "6", y: "7", width: "4", height: "12", rx: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "7", width: "4", height: "7", rx: "1" })
    ] }),
    alignCV: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 12h18" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "6", y: "5", width: "4", height: "14", rx: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "8", width: "4", height: "8", rx: "1" })
    ] }),
    alignB: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 20h18" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "6", y: "5", width: "4", height: "12", rx: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "10", width: "4", height: "7", rx: "1" })
    ] }),
    camera: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12.5", r: "3.5" })
    ] }),
    particles: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "7", r: "1.5" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "17", cy: "5", r: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "11", r: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "5", cy: "16", r: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "18", cy: "15", r: "1.5" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "11", cy: "19", r: "1" })
    ] }),
    effects: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M19 17l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" })
    ] }),
    rotate: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20 12a8 8 0 1 1-2.3-5.6" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M20 4v5h-5" })
    ] }),
    captions: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 15h4M13 15h4M7 11h10" })
    ] }),
    mute: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M11 5 6 9H3v6h3l5 4z" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m22 9-6 6M16 9l6 6" })
    ] }),
    mic: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "9", y: "3", width: "6", height: "11", rx: "3" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 11a7 7 0 0 0 14 0M12 18v3" })
    ] }),
    queue: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 6h16M4 12h10M4 18h7" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m16 15 3 3 3-3M19 18V10" })
    ] }),
    sparkle: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z" })
  };
  function Icon({ name, size = 16, className }) {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { className: "ico " + (className || ""), width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: P[name] });
  }

  // src/ui/controls.tsx
  var import_jsx_runtime2 = __toESM(require_jsx_runtime());
  function IconButton({ icon, tip, onClick, active, disabled, danger, size = 16, label, className, testId }) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        type: "button",
        className: `ibtn ${active ? "on" : ""} ${danger ? "danger" : ""} ${label ? "withlabel" : ""} ${className || ""}`,
        "data-tip": tip,
        "aria-label": tip,
        "data-testid": testId,
        disabled,
        onClick,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon, { name: icon, size }),
          label && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: label })
        ]
      }
    );
  }
  function NumberField({ label, value, onChange, step = 1, min, max, unit, precision = 0, testId, width }) {
    const [text, setText] = (0, import_react2.useState)(fmt(value));
    const [editing, setEditing] = (0, import_react2.useState)(false);
    const keyRef = (0, import_react2.useRef)("");
    (0, import_react2.useEffect)(() => {
      if (!editing) setText(fmt(value));
    }, [value, editing]);
    function fmt(v) {
      return Number.isFinite(v) ? precision ? v.toFixed(precision) : String(Math.round(v)) : "0";
    }
    function clamp(v) {
      if (min !== void 0) v = Math.max(min, v);
      if (max !== void 0) v = Math.min(max, v);
      return precision ? Number(v.toFixed(precision)) : Math.round(v);
    }
    function commitText() {
      const v = parseFloat(text.replace(",", "."));
      if (Number.isFinite(v) && clamp(v) !== value) onChange(clamp(v), "type-" + Math.random());
      setEditing(false);
    }
    function onScrub(e) {
      e.preventDefault();
      const x0 = e.clientX;
      const v0 = value;
      keyRef.current = "scrub-" + Math.random();
      const move = (ev) => {
        const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
        onChange(clamp(v0 + (ev.clientX - x0) * step * mult), keyRef.current);
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        endMerge();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    }
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "numfield", style: width ? { width } : void 0, children: [
      label && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "scrub", onPointerDown: onScrub, "data-tip": "Arraste para ajustar (Shift = r\xE1pido, Alt = fino)", children: label }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "input",
        {
          "data-testid": testId,
          value: text,
          onFocus: (e) => {
            setEditing(true);
            e.target.select();
          },
          onChange: (e) => setText(e.target.value),
          onBlur: commitText,
          onKeyDown: (e) => {
            if (e.key === "Enter") {
              commitText();
              e.target.blur();
            }
            if (e.key === "Escape") {
              setEditing(false);
              setText(fmt(value));
              e.target.blur();
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const nv = clamp(value + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
              onChange(nv, "arrow-" + label);
              setText(fmt(nv));
            }
          }
        }
      ),
      unit && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "unit", children: unit })
    ] });
  }
  function ColorField({ value, onChange, testId }) {
    const key = (0, import_react2.useRef)("color-" + Math.random());
    const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "colorfield", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("input", { type: "color", "data-testid": testId, value: hex, onChange: (e) => onChange(e.target.value, key.current), onBlur: () => {
        key.current = "color-" + Math.random();
        endMerge();
      } }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "hex", children: hex.toUpperCase() })
    ] });
  }
  function Select({ value, options, onChange, testId }) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("select", { className: "select", "data-testid": testId, value: String(value), onChange: (e) => {
      const o = options.find((x) => String(x.value) === e.target.value);
      if (o) onChange(o.value);
    }, children: options.map((o) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: String(o.value), children: o.label }, String(o.value))) });
  }
  function Row({ label, children }) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "rowlabel", children: label }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "rowbody", children })
    ] });
  }
  function Section({ title, children, right }) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: "section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("header", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h4", { children: title }),
        right
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "sectionbody", children })
    ] });
  }
  function formatTime(t, fps) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const f = Math.floor(Math.round((t - Math.floor(t)) * fps * 1e3) / 1e3) % fps;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
  }
  function formatBytes(n) {
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(0) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }

  // src/ui/MediaInspector.tsx
  var import_jsx_runtime3 = __toESM(require_jsx_runtime());
  function VolumeRow({ clip, lt, inside }) {
    const fps = useStore((s) => s.project.settings.fps);
    const animated = isAnimated(clip, "volume");
    const onKey = !!keyAt(clip, "volume", lt, fps);
    const mut = (label, fn, merge) => commit(label, (p) => fn(findClip(p, clip.id).clip), { merge });
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "proprow", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "button",
        {
          className: `kfbtn ${animated ? "animated" : ""} ${onKey ? "onkey" : ""}`,
          disabled: !inside,
          "data-tip": "Keyframe de volume",
          "data-testid": "kf-volume",
          onClick: () => mut("Keyframe de volume", (c) => {
            toggleKeyframe(c, "volume", lt, fps);
          }),
          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon, { name: onKey ? "diamondFill" : "diamond", size: 12 })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "proplabel", children: "Volume" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: valueAt(clip, "volume", lt), min: 0, max: 200, unit: "%", testId: "prop-volume", onChange: (v, k) => mut("Volume", (c) => setPropAt(c, "volume", lt, v, fps), k) })
    ] });
  }
  function VideoSection({ clip, upd, lt, inside }) {
    const asset = useStore((s) => s.project.assets.find((a) => a.id === clip.assetId));
    const v = (fn) => (c) => fn(c);
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: "V\xEDdeo", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Arquivo", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "muted small", children: [
        asset?.name,
        " \xB7 ",
        asset?.duration?.toFixed(2),
        "s",
        asset?.width ? ` \xB7 ${asset.width}\xD7${asset.height}` : ""
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "In\xEDcio no arquivo", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: clip.trimIn, min: 0, max: Math.max(0, (asset?.duration || 0) - 0.1), step: 0.05, precision: 2, unit: "s", testId: "video-trimin", onChange: (x, k) => upd("In\xEDcio no arquivo", v((c) => {
        c.trimIn = round3(x);
      }), k) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Velocidade", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: clip.speed, min: 0.1, max: 8, step: 0.05, precision: 2, unit: "\xD7", testId: "video-speed", onChange: (x, k) => upd("Velocidade", v((c) => {
        c.speed = x;
      }), k) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { label: "Op\xE7\xF5es", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "checkbox", checked: clip.reverse, onChange: (e) => upd("Reverso", v((c) => {
            c.reverse = e.target.checked;
          })), "data-testid": "video-reverse" }),
          " reverso"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "checkbox", checked: clip.muted, onChange: (e) => upd("Mudo", v((c) => {
            c.muted = e.target.checked;
          })) }),
          " sem som"
        ] })
      ] }),
      !clip.muted && !clip.reverse && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(VolumeRow, { clip, lt, inside }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "hint", children: "Velocidade muda o andamento e o tom do som. No modo reverso o som do v\xEDdeo n\xE3o \xE9 usado." })
    ] });
  }
  function AudioSection({ clip, upd, lt, inside }) {
    const project = useStore((s) => s.project);
    const asset = project.assets.find((a2) => a2.id === clip.assetId);
    const track = project.tracks.find((t) => t.id === clip.trackId);
    const a = (fn) => (c) => fn(c);
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: "\xC1udio", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Arquivo", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "muted small", children: [
        asset?.name,
        " \xB7 ",
        asset?.duration?.toFixed(2),
        "s"
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(VolumeRow, { clip, lt, inside }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "In\xEDcio no arquivo", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: clip.trimIn, min: 0, max: Math.max(0, (asset?.duration || 0) - 0.1), step: 0.05, precision: 2, unit: "s", testId: "audio-trimin", onChange: (x, k) => upd("In\xEDcio no arquivo", a((c) => {
        c.trimIn = round3(x);
      }), k) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Fade in", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: clip.fadeIn, min: 0, max: clip.duration, step: 0.05, precision: 2, unit: "s", testId: "audio-fadein", onChange: (x, k) => upd("Fade in", a((c) => {
        c.fadeIn = x;
      }), k) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Fade out", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: clip.fadeOut, min: 0, max: clip.duration, step: 0.05, precision: 2, unit: "s", testId: "audio-fadeout", onChange: (x, k) => upd("Fade out", a((c) => {
        c.fadeOut = x;
      }), k) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { label: "Faixa", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          Select,
          {
            value: track?.role || "music",
            options: Object.keys(AUDIO_ROLE_LABEL).map((r) => ({ value: r, label: AUDIO_ROLE_LABEL[r] })),
            onChange: (r) => commit("Mover para faixa", (p) => {
              const c = findClip(p, clip.id).clip;
              c.trackId = audioTrack(p, r);
            })
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "checkbox", checked: clip.muted, onChange: (e) => upd("Mudo", a((c) => {
            c.muted = e.target.checked;
          })), "data-testid": "audio-mute" }),
          " mudo"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "btnrow", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("button", { className: "btn small", onClick: () => setState({ panel: "captions" }), children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon, { name: "captions", size: 12 }),
        " Gerar legendas sincronizadas"
      ] }) })
    ] });
  }
  function SubtitleSection({ clip, upd }) {
    const s = clip.style;
    const sc = (fn) => (c) => fn(c);
    const st = (label, fn, m) => upd(label, sc((c) => fn(c.style)), m);
    const words = clip.words.length ? clip.words : distributeWords(clip.text, clip.duration);
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: "Legenda", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "textarea",
          {
            className: "textarea",
            rows: 2,
            value: clip.text,
            "data-testid": "caption-text",
            onChange: (e) => upd("Texto da legenda", sc((c) => {
              c.text = e.target.value;
              c.name = e.target.value.slice(0, 24) || "Legenda";
              c.words = distributeWords(e.target.value, c.duration);
            }), "cap" + clip.id)
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "chips", children: CAPTION_STYLES.map((cs) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { className: `chip ${clip.captionStyle === cs.id ? "on" : ""}`, onClick: () => applyCaptionStyle([clip.id], cs.id), "data-testid": "capstyle-" + cs.id, children: cs.label }, cs.id)) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Anima\xE7\xE3o", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Select, { value: clip.captionAnim, options: CAPTION_ANIMS.map((x) => ({ value: x.id, label: x.label })), onChange: (v) => upd("Anima\xE7\xE3o da legenda", sc((c) => {
          c.captionAnim = v;
        })), testId: "caption-anim" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Destaque", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ColorField, { value: clip.highlightColor, onChange: (v, k) => upd("Cor de destaque", sc((c) => {
          c.highlightColor = v;
        }), k) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Fonte", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Select, { value: s.font, options: FONTS.map((f) => ({ value: f, label: f })), onChange: (v) => st("Fonte", (x) => {
          x.font = v;
        }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Tamanho", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: s.size, min: 8, max: 400, unit: "px", onChange: (v, k) => st("Tamanho", (x) => {
          x.size = v;
        }, k), testId: "caption-size" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Cor", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ColorField, { value: s.color, onChange: (v, k) => st("Cor", (x) => {
          x.color = v;
        }, k) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { label: "Contorno", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ColorField, { value: s.strokeColor, onChange: (v, k) => st("Cor do contorno", (x) => {
            x.strokeColor = v;
          }, k) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: s.strokeWidth, min: 0, max: 60, unit: "px", width: 80, onChange: (v, k) => st("Contorno", (x) => {
            x.strokeWidth = v;
          }, k) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Row, { label: "Sombra", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "checkbox", checked: s.shadow, onChange: (e) => st("Sombra", (x) => {
            x.shadow = e.target.checked;
          }) }),
          " ativa"
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Row, { label: "Fundo", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "check", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "checkbox", checked: !!s.boxColor, onChange: (e) => st("Fundo", (x) => {
              x.boxColor = e.target.checked ? "rgba(0,0,0,0.6)" : null;
            }) }),
            " caixa"
          ] }),
          s.boxColor && /^#/.test(s.boxColor) && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ColorField, { value: s.boxColor, onChange: (v, k) => st("Cor do fundo", (x) => {
            x.boxColor = v;
          }, k) })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Section, { title: "Tempo das palavras", right: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { className: "btn small", onClick: () => upd("Redistribuir tempos", sc((c) => {
        c.words = distributeWords(c.text, c.duration);
      })), children: "Redistribuir" }), children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "wordlist", "data-testid": "caption-words", children: words.map((w, i) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "worditem", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "wtext", children: w.text }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: w.start, min: 0, max: clip.duration, step: 0.05, precision: 2, unit: "s", onChange: (v, k) => upd("Tempo da palavra", sc((c) => {
            c.words = (c.words.length ? c.words : words).map((x, j) => j === i ? { ...x, start: round3(v) } : x);
          }), k) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NumberField, { value: w.end, min: 0, max: clip.duration, step: 0.05, precision: 2, unit: "s", onChange: (v, k) => upd("Tempo da palavra", sc((c) => {
            c.words = (c.words.length ? c.words : words).map((x, j) => j === i ? { ...x, end: round3(v) } : x);
          }), k) })
        ] }, i)) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "hint", children: "Tempos relativos ao in\xEDcio da legenda. Gerados pela detec\xE7\xE3o de fala ou distribu\xEDdos pelo tamanho das palavras; a arquitetura aceita tempos vindos de reconhecimento de fala (Fase 8.1)." })
      ] })
    ] });
  }

  // src/ui/Inspector.tsx
  var import_jsx_runtime4 = __toESM(require_jsx_runtime());
  var ANIMS = [
    { value: "none", label: "Nenhuma" },
    { value: "fade", label: "Fade" },
    { value: "slideUp", label: "Slide \u2191" },
    { value: "slideDown", label: "Slide \u2193" },
    { value: "slideLeft", label: "Slide \u2190" },
    { value: "slideRight", label: "Slide \u2192" },
    { value: "zoom", label: "Zoom" },
    { value: "pop", label: "Pop" },
    { value: "bounce", label: "Bounce" },
    { value: "typewriter", label: "Typewriter (texto)" },
    { value: "glitch", label: "Glitch" },
    { value: "shake", label: "Shake" }
  ];
  var WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => ({ value: w, label: `${w}${w === 400 ? " (normal)" : w === 700 ? " (negrito)" : ""}` }));
  var BLENDS = [
    { value: "normal", label: "Normal" },
    { value: "screen", label: "Tela (screen)" },
    { value: "multiply", label: "Multiplicar" },
    { value: "overlay", label: "Sobrepor" },
    { value: "lighter", label: "Adicionar (luz)" },
    { value: "soft-light", label: "Luz suave" }
  ];
  function Inspector() {
    const project = useStore((s) => s.project);
    const sel = useStore((s) => s.selection);
    const f = findClip(project, sel.clipId);
    let body;
    if (f) body = /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ClipInspector, { clipId: f.clip.id });
    else if (sel.cameraSceneId && project.scenes.find((s) => s.id === sel.cameraSceneId)) body = /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(CameraInspector, { sceneId: sel.cameraSceneId });
    else if (sel.trackId && project.tracks.find((t) => t.id === sel.trackId)) body = /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(LayerInspector, { trackId: sel.trackId });
    else if (sel.sceneId && project.scenes.find((s) => s.id === sel.sceneId)) body = /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SceneInspector, { sceneId: sel.sceneId });
    else body = /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ProjectInspector, {});
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("aside", { className: "inspector", "data-testid": "inspector", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "panelhead", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "sparkle", size: 14 }),
        " Inspector"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "inspector-body", children: body })
    ] });
  }
  function useOwnerTime(owner) {
    const project = useStore((s) => s.project);
    const time = useStore((s) => s.time);
    const o = resolveOwner(project, owner);
    if (!o) return null;
    const raw = time - o.start;
    return { o, lt: Math.min(o.duration, Math.max(0, raw)), inside: raw >= -1e-6 && raw <= o.duration + 1e-6, fps: project.settings.fps };
  }
  function PropRow({ owner, def, testPrefix = "prop-" }) {
    const ot = useOwnerTime(owner);
    if (!ot) return null;
    const { o, lt, inside, fps } = ot;
    const animated = isAnimated(o.obj, def.id);
    const onKey = !!keyAt(o.obj, def.id, lt, fps);
    const mutate = (label, fn, merge) => commit(label, (p) => fn(resolveOwner(p, owner)), { merge });
    const jump = (dir) => {
      const keys = sortedKeys(o.obj, def.id);
      const k = dir > 0 ? keys.find((x) => x.t > lt + 1e-4) : [...keys].reverse().find((x) => x.t < lt - 1e-4);
      if (k) {
        stop();
        selectKey(owner, k.t);
      }
    };
    const tid = def.id.replace("text.", "text-");
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "proprow", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        "button",
        {
          className: `kfbtn ${animated ? "animated" : ""} ${onKey ? "onkey" : ""}`,
          "data-tip": onKey ? "Remover keyframe neste tempo" : "Adicionar keyframe neste tempo",
          "data-testid": "kf-" + tid,
          disabled: !inside,
          onClick: () => mutate(onKey ? "Remover keyframe" : "Adicionar keyframe", (x) => {
            if (x) toggleKeyframe(x.obj, def.id, lt, fps);
          }),
          children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: onKey ? "diamondFill" : "diamond", size: 12 })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "proplabel", children: def.label }),
      animated && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "mini", "data-tip": "Keyframe anterior", onClick: () => jump(-1), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "left", size: 11 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        NumberField,
        {
          value: valueAt(o.obj, def.id, lt),
          step: def.step,
          min: def.min,
          max: def.max,
          unit: def.unit,
          precision: def.precision || 0,
          testId: testPrefix + tid,
          onChange: (v, k) => mutate(def.label, (x) => {
            if (x) setPropAt(x.obj, def.id, lt, v, fps);
          }, k)
        }
      ),
      animated && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "mini", "data-tip": "Pr\xF3ximo keyframe", onClick: () => jump(1), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "right", size: 11 }) })
    ] });
  }
  function KeyframeList({ owner }) {
    const ot = useOwnerTime(owner);
    const selKey = useStore((s) => s.selection.key);
    if (!ot) return null;
    const { o, fps } = ot;
    const paths = Object.keys(o.obj.keyframes).filter((p) => o.obj.keyframes[p]?.length);
    if (!paths.length) return null;
    const mutate = (label, fn, merge) => commit(label, (p) => {
      const x = resolveOwner(p, owner);
      if (x) fn(x);
    }, { merge });
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Section, { title: "Keyframes", right: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "muted small", children: "Ctrl+C / Ctrl+V copia e cola" }), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "kflist", "data-testid": "kf-list", children: paths.map((path) => sortedKeys(o.obj, path).map((k, i, arr) => {
      const sel = selKey && selKey.owner === owner && Math.abs(selKey.t - k.t) < 0.5 / fps;
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: `kfitem2 ${sel ? "sel" : ""}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { className: "kfjump", onClick: () => {
          stop();
          selectKey(owner, k.t);
        }, "data-tip": "Selecionar e ir at\xE9 o keyframe", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "diamondFill", size: 10 }),
          " ",
          propLabel(path, o.obj.effects)
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: k.t, step: 1 / fps, precision: 2, min: 0, max: o.duration, unit: "s", onChange: (v, m) => mutate("Tempo do keyframe", (x) => {
          const kk = x.obj.keyframes[path]?.find((z) => z.id === k.id);
          if (kk) {
            kk.t = round3(Math.round(v * fps) / fps);
            x.obj.keyframes[path].sort((a, b) => a.t - b.t);
          }
        }, m) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: k.value, step: 1, precision: path === "rotation" || path.startsWith("fx.") ? 1 : 0, onChange: (v, m) => mutate("Valor do keyframe", (x) => {
          const kk = x.obj.keyframes[path]?.find((z) => z.id === k.id);
          if (kk) kk.value = v;
        }, m) }),
        i < arr.length - 1 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: k.easing, options: EASINGS.map((e) => ({ value: e.id, label: e.label })), onChange: (v) => mutate("Easing", (x) => {
          const kk = x.obj.keyframes[path]?.find((z) => z.id === k.id);
          if (kk) kk.easing = v;
        }), testId: "kf-easing" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "muted small center", children: "fim" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "mini", "data-tip": "Excluir keyframe", onClick: () => mutate("Excluir keyframe", (x) => removeKeyframe(x.obj, path, k.id)), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "close", size: 11 }) })
      ] }, k.id);
    })) }) });
  }
  function EffectsSection({ target, owner }) {
    const ot = useOwnerTime(owner);
    if (!ot) return null;
    const { o, lt, inside, fps } = ot;
    const effects = o.obj.effects || [];
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "clipId" in target ? "Efeitos" : "Efeitos da cena (ajuste)", right: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("select", { className: "select tiny", value: "", "data-testid": "add-effect", onChange: (e) => {
      if (e.target.value) addEffect(target, e.target.value);
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "", children: "+ Efeito" }),
      EFFECTS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: d.type, children: d.label }, d.type))
    ] }), children: [
      !effects.length && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "muted small", children: "Nenhum efeito. Os par\xE2metros num\xE9ricos aceitam keyframes (\u25C6)." }),
      effects.map((fx, i) => {
        const def = effectDef(fx.type);
        return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: `fxcard ${fx.enabled ? "" : "off"}`, "data-testid": "fx-" + fx.type, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fxhead", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "check", children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", checked: fx.enabled, onChange: (e) => updateEffect(target, fx.id, (x) => {
                x.enabled = e.target.checked;
              }) }),
              " ",
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("b", { children: def.label })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "grow" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "mini", disabled: i === 0, "data-tip": "Subir", onClick: () => moveEffect(target, fx.id, -1), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "up", size: 11 }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "mini", disabled: i === effects.length - 1, "data-tip": "Descer", onClick: () => moveEffect(target, fx.id, 1), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "down", size: 11 }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "mini", "data-tip": "Remover efeito", onClick: () => removeEffect(target, fx.id), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "trash", size: 11 }) })
          ] }),
          def.params.map((pd) => {
            if (pd.kind === "color") return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: pd.label, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: String(fx.params[pd.key]), onChange: (v, k) => updateEffect(target, fx.id, (x) => {
              x.params[pd.key] = v;
            }, k) }) }, pd.key);
            const path = `fx.${fx.id}.${pd.key}`;
            const animated = isAnimated(o.obj, path);
            const onKey = !!keyAt(o.obj, path, lt, fps);
            return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "proprow", children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                "button",
                {
                  className: `kfbtn ${animated ? "animated" : ""} ${onKey ? "onkey" : ""}`,
                  disabled: !inside,
                  "data-tip": "Keyframe deste par\xE2metro",
                  onClick: () => commit("Keyframe de efeito", (p) => {
                    const x = resolveOwner(p, owner);
                    if (x) toggleKeyframe(x.obj, path, lt, fps);
                  }),
                  children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: onKey ? "diamondFill" : "diamond", size: 12 })
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "proplabel", children: pd.label }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                NumberField,
                {
                  value: valueAt(o.obj, path, lt),
                  min: pd.min,
                  max: pd.max,
                  step: pd.step || 1,
                  unit: pd.unit,
                  testId: `fxp-${fx.type}-${pd.key}`,
                  onChange: (v, k) => setEffectParam(target, fx.id, pd.key, v, lt, k)
                }
              )
            ] }, pd.key);
          })
        ] }, fx.id);
      })
    ] });
  }
  function ProjectInspector() {
    const project = useStore((s) => s.project);
    const st = project.settings;
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "Projeto", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Nome", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { className: "text", value: project.name, onChange: (e) => commit("Nome do projeto", (p) => {
          p.name = e.target.value;
        }, { merge: "pname" }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Formato", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: st.presetId, options: FORMAT_PRESETS.map((f) => ({ value: f.id, label: `${f.label} \xB7 ${f.ratio}` })), onChange: (v) => setProjectSettings(v) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "FPS", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: st.fps, options: FPS_OPTIONS.map((f) => ({ value: f, label: `${f} fps` })), onChange: (v) => setProjectSettings(st.presetId, v) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Resolu\xE7\xE3o", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "muted", children: [
          st.width,
          " \xD7 ",
          st.height
        ] }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "hint", children: "Selecione um clipe, a c\xE2mera de uma cena ou uma camada para editar. Clique na pr\xE9via para selecionar e use as al\xE7as para mover, redimensionar e girar." })
    ] });
  }
  function SceneInspector({ sceneId }) {
    const project = useStore((s) => s.project);
    const scene = project.scenes.find((s) => s.id === sceneId);
    const idx = project.scenes.indexOf(scene);
    const upd = (label, fn, merge) => commit(label, (p) => fn(p.scenes.find((s) => s.id === sceneId)), { merge });
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: `Cena ${idx + 1}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Nome", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { className: "text", value: scene.name, onChange: (e) => upd("Nome da cena", (s) => {
          s.name = e.target.value;
        }, "sname" + sceneId) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Dura\xE7\xE3o", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: scene.duration, step: 0.1, precision: 2, min: 0.5, unit: "s", onChange: (v, k) => upd("Dura\xE7\xE3o da cena", (s) => setSceneDuration(s, v), k), testId: "scene-duration" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Fundo", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: scene.background, onChange: (v, k) => upd("Fundo da cena", (s) => {
          s.background = v;
        }, k) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "In\xEDcio", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "muted", children: [
          sceneStarts(project)[idx].toFixed(2),
          "s"
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Elementos", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "muted", children: [
          scene.clips.length,
          " clipe(s)"
        ] }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Section, { title: "Transi\xE7\xE3o de entrada", children: idx === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "muted small", children: "A primeira cena n\xE3o tem transi\xE7\xE3o de entrada." }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Tipo", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: scene.transition.type, options: TRANSITIONS.map((t) => ({ value: t.id, label: t.label })), onChange: (v) => setTransition(sceneId, v), testId: "transition-type" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Dura\xE7\xE3o", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: scene.transition.duration, step: 0.05, precision: 2, min: 0.1, max: scene.duration, unit: "s", onChange: (v, k) => setTransition(sceneId, scene.transition.type, v, k) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "hint", children: "A cena anterior fica congelada no \xFAltimo quadro enquanto a transi\xE7\xE3o acontece." })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Section, { title: "C\xE2mera", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { className: "btn small", "data-testid": "edit-camera", onClick: () => {
        stop();
        seek(sceneStarts(project)[idx]);
        select({ cameraSceneId: sceneId });
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "video", size: 13 }),
        " Editar c\xE2mera desta cena"
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(EffectsSection, { target: { sceneId }, owner: "cam:" + sceneId })
    ] });
  }
  function CameraInspector({ sceneId }) {
    const project = useStore((s) => s.project);
    const scene = project.scenes.find((s) => s.id === sceneId);
    const owner = "cam:" + sceneId;
    const [focus, setFocus] = import_react3.default.useState("");
    const [intensity, setIntensity] = import_react3.default.useState(100);
    const focusable = scene.clips.filter((c) => c.type !== "audio");
    const applyPreset = (id) => {
      const c = scene.clips.find((x) => x.id === focus);
      cameraPreset(sceneId, id, c ? { x: c.transform.x, y: c.transform.y } : void 0, intensity / 100);
    };
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: `C\xE2mera \xB7 ${scene.name}`, children: [
        CAMERA_PROPS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PropRow, { owner, def: d, testPrefix: "cam-" }, d.id)),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Freq. tremor", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: scene.camera.shakeSpeed, min: 0.5, max: 60, step: 0.5, precision: 1, unit: "Hz", onChange: (v, k) => commit("Frequ\xEAncia do tremor", (p) => {
          p.scenes.find((s) => s.id === sceneId).camera.shakeSpeed = v;
        }, { merge: k }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "btnrow", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "btn small", onClick: () => resetCamera(sceneId), children: "Redefinir c\xE2mera" }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "Movimentos prontos", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Focar em", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: focus, options: [{ value: "", label: "Centro do quadro" }, ...focusable.map((c) => ({ value: c.id, label: c.name }))], onChange: setFocus }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Intensidade", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: intensity, min: 10, max: 300, unit: "%", onChange: (v) => setIntensity(v) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "presetbtns", children: CAMERA_PRESETS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "chip", "data-tip": p.hint, onClick: () => applyPreset(p.id), "data-testid": "campreset-" + p.id, children: p.label }, p.id)) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "hint", children: 'Os movimentos viram keyframes de c\xE2mera que voc\xEA pode ajustar. "Revelar" come\xE7a bem perto do foco e se afasta mostrando tudo.' })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(KeyframeList, { owner })
    ] });
  }
  function LayerInspector({ trackId }) {
    const project = useStore((s) => s.project);
    const tr = project.tracks.find((t) => t.id === trackId);
    const idx = project.tracks.indexOf(tr);
    const count = project.scenes.reduce((n, s) => n + s.clips.filter((c) => c.trackId === trackId).length, 0);
    const upd = (label, fn, merge) => commit(label, (p) => fn(p.tracks.find((t) => t.id === trackId)), { merge });
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "Camada", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Nome", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { className: "text", value: tr.name, onChange: (e) => upd("Renomear camada", (t) => {
        t.name = e.target.value;
      }, "tname" + trackId), "data-testid": "layer-name" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Tipo", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "muted", children: [
        tr.kind,
        " \xB7 ",
        count,
        " clipe(s) \xB7 posi\xE7\xE3o ",
        idx + 1,
        " de ",
        project.tracks.length
      ] }) }),
      tr.kind !== "audio" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Opacidade", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: tr.opacity, min: 0, max: 100, unit: "%", onChange: (v, k) => upd("Opacidade da camada", (t) => {
          t.opacity = v;
        }, k), testId: "layer-opacity" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Mesclagem", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: tr.blend, options: BLENDS, onChange: (v) => upd("Mesclagem", (t) => {
          t.blend = v;
        }) }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Estado", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", checked: tr.hidden, onChange: (e) => upd("Ocultar camada", (t) => {
            t.hidden = e.target.checked;
          }) }),
          " oculta"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", checked: tr.locked, onChange: (e) => upd("Bloquear camada", (t) => {
            t.locked = e.target.checked;
          }) }),
          " bloqueada"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "btnrow", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { className: "btn small", disabled: idx === 0, onClick: () => commit("Ordem das camadas", (p) => {
          const [t] = p.tracks.splice(idx, 1);
          p.tracks.splice(idx - 1, 0, t);
        }), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "up", size: 12 }),
          " Para frente"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { className: "btn small", disabled: idx === project.tracks.length - 1, onClick: () => commit("Ordem das camadas", (p) => {
          const [t] = p.tracks.splice(idx, 1);
          p.tracks.splice(idx + 1, 0, t);
        }), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "down", size: 12 }),
          " Para tr\xE1s"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { className: "btn small", onClick: () => duplicateTrack(trackId), "data-testid": "layer-duplicate", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "copy", size: 12 }),
          " Duplicar"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { className: "btn small danger", onClick: () => commit("Excluir camada", (p) => {
          p.tracks = p.tracks.filter((t) => t.id !== trackId);
          for (const s of p.scenes) s.clips = s.clips.filter((c) => c.trackId !== trackId);
        }), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "trash", size: 12 }),
          " Excluir",
          count ? ` (+${count} clipes)` : ""
        ] })
      ] })
    ] });
  }
  function SizeRows({ clip, lt }) {
    const it = getDrawn(clip.id);
    const fps = useStore((s2) => s2.project.settings.fps);
    if (!it) return null;
    const s = valueAt(clip, "scale", lt) / 100;
    const sx = valueAt(clip, "scaleX", lt) / 100, sy = valueAt(clip, "scaleY", lt) / 100;
    const W = Math.abs(it.w * s * sx), H = Math.abs(it.h * s * sy);
    const set = (axis, px, k) => {
      const base = axis === "scaleX" ? it.w * s : it.h * s;
      if (!base) return;
      commit(axis === "scaleX" ? "Largura" : "Altura", (p) => {
        const c = findClip(p, clip.id).clip;
        setPropAt(c, axis, lt, Math.round(px / base * 1e3) / 10, fps);
      }, { merge: k });
    };
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "proprow sizerow", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "kfspacer" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "proplabel", children: "Tamanho" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { label: "L", value: W, min: 1, onChange: (v, k) => set("scaleX", v, k), testId: "prop-width" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { label: "A", value: H, min: 1, onChange: (v, k) => set("scaleY", v, k), testId: "prop-height" })
    ] });
  }
  function ClipInspector({ clipId }) {
    const project = useStore((s) => s.project);
    const time = useStore((s) => s.time);
    const f = findClip(project, clipId);
    const clip = f.clip;
    const owner = "clip:" + clipId;
    const rawLt = time - f.sceneStart - clip.start;
    const inside = rawLt >= -1e-6 && rawLt <= clip.duration + 1e-6;
    const lt = Math.min(clip.duration, Math.max(0, rawLt));
    const upd = (label, fn, merge) => commit(label, (p) => fn(findClip(p, clipId).clip), { merge });
    const visual = clip.type !== "audio";
    const typeLabel = { image: "Imagem", text: "Texto", particles: "Part\xEDculas", video: "V\xEDdeo", audio: "\xC1udio", subtitle: "Legenda" }[clip.type];
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: typeLabel, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Nome", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { className: "text", value: clip.name, onChange: (e) => upd("Renomear", (c) => {
          c.name = e.target.value;
        }, "cname" + clipId) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "In\xEDcio", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: clip.start, step: 0.05, precision: 2, min: 0, max: f.scene.duration - clip.duration, unit: "s", onChange: (v, k) => upd("In\xEDcio", (c) => {
          c.start = round3(v);
        }, k) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Dura\xE7\xE3o", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: clip.duration, step: 0.05, precision: 2, min: 0.1, max: f.scene.duration - clip.start, unit: "s", onChange: (v, k) => upd("Dura\xE7\xE3o", (c) => {
          c.duration = round3(v);
        }, k), testId: "clip-duration" }) })
      ] }),
      visual && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "Transforma\xE7\xE3o", right: !inside ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "warn", children: "Cursor fora do clipe" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "muted small", children: [
        "t = ",
        lt.toFixed(2),
        "s"
      ] }), children: [
        CLIP_PROPS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PropRow, { owner, def: d }, d.id)),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SizeRows, { clip, lt }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "alignrow", "data-testid": "align", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(IconButton, { icon: "alignL", tip: "Alinhar \xE0 esquerda", onClick: () => alignSelected("left") }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(IconButton, { icon: "alignCH", tip: "Centralizar na horizontal", onClick: () => alignSelected("hcenter"), testId: "align-hcenter" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(IconButton, { icon: "alignR", tip: "Alinhar \xE0 direita", onClick: () => alignSelected("right") }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(IconButton, { icon: "alignT", tip: "Alinhar ao topo", onClick: () => alignSelected("top"), testId: "align-top" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(IconButton, { icon: "alignCV", tip: "Centralizar na vertical", onClick: () => alignSelected("vcenter") }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(IconButton, { icon: "alignB", tip: "Alinhar \xE0 base", onClick: () => alignSelected("bottom") }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "grow" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "btn small", onClick: () => upd("Redefinir", (c) => {
            c.keyframes = Object.fromEntries(Object.entries(c.keyframes).filter(([k]) => !CLIP_PROPS.some((d) => d.id === k)));
            c.transform = { x: 0, y: 0, scale: 100, scaleX: 100, scaleY: 100, rotation: 0, opacity: 100, blur: 0 };
          }), children: "Redefinir" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "hint", children: "\u25C6 cria um keyframe. Depois mova o cursor e altere o valor: outro keyframe \xE9 criado automaticamente." })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(KeyframeList, { owner }),
      (clip.type === "image" || clip.type === "video") && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: clip.type === "image" ? "Imagem" : "Enquadramento", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Ajuste", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: clip.fit, options: [{ value: "contain", label: "Caber no quadro" }, { value: "cover", label: "Preencher o quadro" }], onChange: (v) => upd("Ajuste", (c) => {
          c.fit = v;
        }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Corte (crop)", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "cropgrid", children: ["left", "right", "top", "bottom"].map((side) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { label: { left: "E", right: "D", top: "T", bottom: "B" }[side], value: clip.crop[side], min: 0, max: 95, unit: "%", onChange: (v, k) => upd("Crop", (c) => {
          c.crop[side] = v;
        }, k) }, side)) }) })
      ] }),
      clip.type === "text" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(TextSection, { clipId, owner }),
      clip.type === "video" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(VideoSection, { clip, upd, lt, inside }),
      clip.type === "audio" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(AudioSection, { clip, upd, lt, inside }),
      clip.type === "subtitle" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SubtitleSection, { clip, upd }),
      clip.type === "particles" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ParticleSection, { clip, upd }),
      visual && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(EffectsSection, { target: { clipId }, owner }),
      visual && clip.type !== "subtitle" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "Anima\xE7\xE3o de entrada / sa\xEDda", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Entrada", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: clip.anim.in, options: ANIMS, onChange: (v) => upd("Anima\xE7\xE3o de entrada", (c) => {
            c.anim.in = v;
          }), testId: "anim-in" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: clip.anim.inDuration, step: 0.05, precision: 2, min: 0.05, max: clip.duration, unit: "s", width: 84, onChange: (v, k) => upd("Dura\xE7\xE3o da entrada", (c) => {
            c.anim.inDuration = v;
          }, k) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Sa\xEDda", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: clip.anim.out, options: ANIMS, onChange: (v) => upd("Anima\xE7\xE3o de sa\xEDda", (c) => {
            c.anim.out = v;
          }), testId: "anim-out" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: clip.anim.outDuration, step: 0.05, precision: 2, min: 0.05, max: clip.duration, unit: "s", width: 84, onChange: (v, k) => upd("Dura\xE7\xE3o da sa\xEDda", (c) => {
            c.anim.outDuration = v;
          }, k) })
        ] })
      ] })
    ] });
  }
  function TextSection({ clipId, owner }) {
    const project = useStore((s2) => s2.project);
    const clip = findClip(project, clipId).clip;
    const s = clip.style;
    const upd = (label, fn, merge) => commit(label, (p) => fn(findClip(p, clipId).clip), { merge });
    const st = (label, fn, m) => upd(label, (c) => fn(c.style), m);
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "Texto", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        "textarea",
        {
          className: "textarea",
          "data-testid": "text-content",
          value: clip.text,
          rows: 3,
          onChange: (e) => upd("Editar texto", (c) => {
            c.text = e.target.value;
            c.name = e.target.value.split("\n")[0].slice(0, 24) || "Texto";
          }, "text" + clip.id)
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "chips", children: TEXT_STYLE_PRESETS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "chip", onClick: () => st("Estilo " + p.label, (x) => Object.assign(x, p.style, { gradient: { ...x.gradient, ...p.style.gradient || { enabled: false } } })), children: p.label }, p.id)) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Fonte", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: s.font, options: FONTS.map((f) => ({ value: f, label: f })), onChange: (v) => st("Fonte", (x) => {
        x.font = v;
      }), testId: "text-font" }) }),
      TEXT_PROPS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PropRow, { owner, def: d }, d.id)),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Peso", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: s.weight, options: WEIGHTS, onChange: (v) => st("Peso", (x) => {
        x.weight = v;
        x.bold = v >= 600;
      }), testId: "text-weight" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Estilo", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "seg", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: s.italic ? "on" : "", onClick: () => st("It\xE1lico", (x) => {
          x.italic = !x.italic;
        }), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("i", { children: "I" }) }),
        ["left", "center", "right"].map((a) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: s.align === a ? "on" : "", onClick: () => st("Alinhamento", (x) => {
          x.align = a;
        }), children: a === "left" ? "Esq" : a === "center" ? "Centro" : "Dir" }, a))
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Cor", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: s.color, onChange: (v, k) => st("Cor", (x) => {
        x.color = v;
      }, k) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Gradiente", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", checked: s.gradient.enabled, onChange: (e) => st("Gradiente", (x) => {
            x.gradient.enabled = e.target.checked;
          }), "data-testid": "text-gradient" }),
          " ativo"
        ] }),
        s.gradient.enabled && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: s.gradient.color2, onChange: (v, k) => st("Cor do gradiente", (x) => {
            x.gradient.color2 = v;
          }, k) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: s.gradient.angle, min: -180, max: 180, unit: "\xB0", width: 74, onChange: (v, k) => st("\xC2ngulo do gradiente", (x) => {
            x.gradient.angle = v;
          }, k) })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Contorno", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: s.strokeColor, onChange: (v, k) => st("Cor do contorno", (x) => {
          x.strokeColor = v;
        }, k) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: s.strokeWidth, min: 0, max: 60, unit: "px", width: 80, onChange: (v, k) => st("Contorno", (x) => {
          x.strokeWidth = v;
        }, k) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Sombra", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", checked: s.shadow, onChange: (e) => st("Sombra", (x) => {
            x.shadow = e.target.checked;
          }) }),
          " ativa"
        ] }),
        s.shadow && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: s.shadowBlur, min: 0, max: 100, unit: "blur", width: 90, onChange: (v, k) => st("Sombra", (x) => {
          x.shadowBlur = v;
        }, k) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Caixa", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", checked: !!s.boxColor, onChange: (e) => st("Caixa", (x) => {
            x.boxColor = e.target.checked ? "#ffffff" : null;
          }) }),
          " fundo"
        ] }),
        s.boxColor && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: s.boxColor, onChange: (v, k) => st("Cor da caixa", (x) => {
          x.boxColor = v;
        }, k) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Largura m\xE1x.", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: s.maxWidth, min: 10, max: 100, unit: "%", onChange: (v, k) => st("Largura", (x) => {
        x.maxWidth = v;
      }, k), testId: "text-maxwidth" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Entrelinha", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: s.lineHeight, min: 0.6, max: 3, step: 0.05, precision: 2, onChange: (v, k) => st("Entrelinha", (x) => {
        x.lineHeight = v;
      }, k) }) })
    ] });
  }
  function ParticleSection({ clip, upd }) {
    const p = clip.params;
    const W = useStore((s) => s.project.settings.width), H = useStore((s) => s.project.settings.height);
    const par = (label, fn, m) => upd(label, (c) => fn(c.params), m);
    const num = (key, label, min, max, unit = "", step = 1) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(NumberField, { value: p[key], min, max, step, precision: step < 1 ? 2 : 0, unit, testId: "pp-" + key, onChange: (v, k) => par(label, (x) => {
      x[key] = v;
    }, k) }) }, key);
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Section, { title: "Part\xEDculas", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Row, { label: "Preset", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: clip.preset, options: PARTICLE_PRESETS.map((x) => ({ value: x.id, label: x.label })), onChange: (v) => upd("Preset de part\xEDculas", (c) => {
        const pc = c;
        pc.preset = v;
        pc.params = { ...presetParams(v, W, H), seed: pc.params.seed };
      }), testId: "particle-preset" }) }),
      num("count", "Quantidade", 0, 5e3),
      num("speed", "Velocidade", 0, 5e3, "px/s"),
      num("size", "Tamanho", 0.5, 600, "px", 0.5),
      num("life", "Dura\xE7\xE3o", 0.1, 30, "s", 0.1),
      num("direction", "Dire\xE7\xE3o", -360, 360, "\xB0"),
      num("spread", "Dispers\xE3o", 0, 360, "\xB0"),
      num("gravity", "Gravidade", -3e3, 3e3, "px/s\xB2"),
      num("wind", "Vento", -2e3, 2e3, "px/s"),
      num("turbulence", "Turbul\xEAncia", 0, 500, "px"),
      num("grow", "Crescimento", -1, 5, "", 0.05),
      num("emitterW", "Emissor L", 0, 8e3, "px"),
      num("emitterH", "Emissor A", 0, 8e3, "px"),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Cores", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: p.color1, onChange: (v, k) => par("Cor inicial", (x) => {
          x.color1 = v;
        }, k) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ColorField, { value: p.color2, onChange: (v, k) => par("Cor final", (x) => {
          x.color2 = v;
        }, k) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Row, { label: "Forma", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Select, { value: p.shape, options: ["soft", "circle", "line", "square", "star"].map((s) => ({ value: s, label: { soft: "Suave", circle: "C\xEDrculo", line: "Risco", square: "Quadrado", star: "Estrela" }[s] })), onChange: (v) => par("Forma", (x) => {
          x.shape = v;
        }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", checked: p.additive, onChange: (e) => par("Brilho aditivo", (x) => {
            x.additive = e.target.checked;
          }) }),
          " brilho"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "btnrow", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { className: "btn small", onClick: () => par("Variar part\xEDculas", (x) => {
        x.seed = Math.floor(Math.random() * 1e5);
      }), children: "Variar (nova semente)" }) })
    ] });
  }

  // src/ui/Modals.tsx
  var import_react5 = __toESM(require_react());

  // src/export/queue.ts
  var import_react4 = __toESM(require_react());

  // src/audio/wav.ts
  function encodeWav(buf) {
    const ch = buf.numberOfChannels, sr = buf.sampleRate, n = buf.length;
    const data = new ArrayBuffer(44 + n * ch * 2);
    const v = new DataView(data);
    const str = (o2, s) => {
      for (let i = 0; i < s.length; i++) v.setUint8(o2 + i, s.charCodeAt(i));
    };
    str(0, "RIFF");
    v.setUint32(4, 36 + n * ch * 2, true);
    str(8, "WAVE");
    str(12, "fmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, ch, true);
    v.setUint32(24, sr, true);
    v.setUint32(28, sr * ch * 2, true);
    v.setUint16(32, ch * 2, true);
    v.setUint16(34, 16, true);
    str(36, "data");
    v.setUint32(40, n * ch * 2, true);
    const chans = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
    let o = 44;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < ch; c++) {
        const s = Math.max(-1, Math.min(1, chans[c][i]));
        v.setInt16(o, s < 0 ? s * 32768 : s * 32767, true);
        o += 2;
      }
    }
    return data;
  }

  // src/export/exportVideo.ts
  async function exportVideo(project, assetsDir, opts, onProgress, isCancelled) {
    const failed = await preloadAll(project.assets.filter((a) => project.scenes.some((s) => s.clips.some((c) => "assetId" in c && c.assetId === a.id))), assetsDir);
    if (failed.length) throw new Error("N\xE3o foi poss\xEDvel carregar: " + failed.join(", "));
    if (document.fonts?.ready) await document.fonts.ready;
    const k = opts.resolution;
    const W = Math.round(project.settings.width * k / 2) * 2;
    const H = Math.round(project.settings.height * k / 2) * 2;
    const fps = project.settings.fps;
    const total = totalFrames(project);
    const duration = total / fps;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx2 = canvas.getContext("2d", { alpha: false });
    const getImage = makeGetter(project.assets, assetsDir);
    const videos = await createExportVideoSource(project, assetsDir);
    if (videos.failed.length) {
      videos.dispose();
      throw new Error("V\xEDdeos que n\xE3o puderam ser abertos: " + videos.failed.join(", "));
    }
    const pool = new LayerPool();
    const t0 = performance.now();
    onProgress({ frame: 0, total, percent: 0, elapsed: 0, eta: 0, stage: "Mixando \xE1udio\u2026" });
    const mix = await renderMixdown(project, assetsDir, Math.max(duration, totalDuration(project)));
    const job = await host.exportBegin({ name: opts.name, outPath: opts.outPath, width: W, height: H, fps, totalFrames: total, quality: opts.quality });
    try {
      if (mix) await host.exportAudio(job.jobId, encodeWav(mix));
      for (let f = 0; f < total; f++) {
        if (isCancelled()) {
          await host.exportCancel(job.jobId);
          return null;
        }
        const t = f / fps;
        await videos.prepare(t);
        renderFrame(ctx2, project, t, { pixelScale: W / project.settings.width, getImage, getVideoFrame: videos.getter, pool });
        const blob = await new Promise((res, rej) => canvas.toBlob((b) => b ? res(b) : rej(new Error("Falha ao codificar quadro")), "image/jpeg", 0.95));
        await host.exportFrame(job.jobId, await blob.arrayBuffer());
        const elapsed = (performance.now() - t0) / 1e3;
        const done = f + 1;
        onProgress({ frame: done, total, percent: Math.round(done / total * 100), elapsed, eta: elapsed / done * (total - done), stage: "Renderizando" });
      }
      onProgress({ frame: total, total, percent: 100, elapsed: (performance.now() - t0) / 1e3, eta: 0, stage: "Finalizando MP4\u2026" });
      const r = await host.exportEnd(job.jobId);
      return { ...r, audio: !!r.audio, encoder: job.encoder, seconds: (performance.now() - t0) / 1e3, width: W, height: H };
    } catch (e) {
      try {
        await host.exportCancel(job.jobId);
      } catch {
      }
      throw e;
    } finally {
      videos.dispose();
    }
  }

  // src/export/queue.ts
  var jobs = [];
  var history = [];
  var listeners4 = /* @__PURE__ */ new Set();
  var running = false;
  var version = 0;
  function emit() {
    version++;
    listeners4.forEach((l) => l());
  }
  function subscribeQueue(l) {
    listeners4.add(l);
    return () => listeners4.delete(l);
  }
  function useQueue() {
    (0, import_react4.useSyncExternalStore)(subscribeQueue, () => version);
    return { jobs, history };
  }
  async function loadHistory() {
    try {
      history = await host.exportHistory();
      emit();
    } catch {
    }
  }
  function enqueue(project, assetsDir, options) {
    const job = {
      id: Math.random().toString(36).slice(2, 9),
      name: options.name,
      project: structuredClone(project),
      assetsDir,
      options,
      status: "queued",
      progress: null,
      addedAt: Date.now(),
      cancel: false
    };
    jobs = [...jobs, job];
    emit();
    pump();
    return job;
  }
  function cancelJob(id) {
    const j = jobs.find((x) => x.id === id);
    if (!j) return;
    if (j.status === "queued") {
      j.status = "cancelled";
      j.finishedAt = Date.now();
      record(j);
    } else if (j.status === "running") j.cancel = true;
    emit();
  }
  function clearFinished() {
    jobs = jobs.filter((j) => j.status === "queued" || j.status === "running");
    emit();
  }
  async function record(j) {
    const p = j.project.settings;
    const entry = {
      id: j.id,
      name: j.name,
      outPath: j.result?.outPath,
      status: j.status === "done" ? "done" : j.status === "cancelled" ? "cancelled" : "error",
      error: j.error,
      width: j.result?.width || Math.round(p.width * j.options.resolution),
      height: j.result?.height || Math.round(p.height * j.options.resolution),
      fps: p.fps,
      duration: totalDuration(j.project),
      size: j.result?.size,
      startedAt: new Date(j.startedAt || j.addedAt).toISOString(),
      finishedAt: new Date(j.finishedAt || Date.now()).toISOString(),
      seconds: j.result?.seconds
    };
    try {
      history = await host.addExportHistory(entry);
    } catch {
      history = [entry, ...history];
    }
    emit();
  }
  async function pump() {
    if (running) return;
    const j = jobs.find((x) => x.status === "queued");
    if (!j) return;
    running = true;
    j.status = "running";
    j.startedAt = Date.now();
    emit();
    try {
      const r = await exportVideo(j.project, j.assetsDir, j.options, (p) => {
        j.progress = p;
        emit();
      }, () => j.cancel);
      if (r) {
        j.status = "done";
        j.result = r;
      } else j.status = "cancelled";
    } catch (e) {
      j.status = "error";
      j.error = e instanceof Error ? e.message : String(e);
    }
    j.finishedAt = Date.now();
    running = false;
    emit();
    await record(j);
    pump();
  }

  // src/ui/Modals.tsx
  var import_jsx_runtime5 = __toESM(require_jsx_runtime());
  function Shell({ title, children, onClose, wide, testId }) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "modal-back", onPointerDown: (e) => {
      if (e.target === e.currentTarget && onClose) onClose();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: `modal ${wide ? "wide" : ""}`, "data-testid": testId, role: "dialog", "aria-label": title, children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("header", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("h3", { children: title }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "mini", onClick: onClose, "aria-label": "Fechar", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "close", size: 14 }) })
      ] }),
      children
    ] }) });
  }
  var close = () => setState({ modal: null });
  function Modals() {
    const modal = useStore((s) => s.modal);
    if (!modal) return null;
    switch (modal.kind) {
      case "export":
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(ExportDialog, {});
      case "queue":
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(QueueDialog, {});
      case "open":
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(OpenDialog, {});
      case "saveAs":
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SaveAsDialog, {});
      case "new":
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(NewDialog, {});
      case "recovery":
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Shell, { title: "Recuperar projeto", testId: "recovery-dialog", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("p", { children: [
            "O Rafa Studio foi fechado com altera\xE7\xF5es n\xE3o salvas",
            modal.data.writtenAt ? ` (${new Date(modal.data.writtenAt).toLocaleString()})` : "",
            "."
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("p", { className: "muted", children: [
            "Projeto: ",
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: modal.data.json.name })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: async () => {
              await host.clearRecovery();
              close();
            }, children: "Descartar" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn primary", onClick: () => restoreRecovery(modal.data), children: "Recuperar" })
          ] })
        ] });
      case "confirm":
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Shell, { title: modal.title, onClose: close, children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { children: modal.message }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: close, children: "Cancelar" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn danger", onClick: () => {
              close();
              modal.onConfirm();
            }, children: modal.confirmLabel })
          ] })
        ] });
    }
  }
  function NewDialog() {
    const [preset, setPreset] = (0, import_react5.useState)("tiktok");
    const [fps, setFps] = (0, import_react5.useState)(30);
    const [name, setName] = (0, import_react5.useState)("Meu v\xEDdeo");
    const dirty = useStore((s) => s.dirty);
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Shell, { title: "Novo projeto", onClose: close, testId: "new-dialog", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "form", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
          "Nome",
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { className: "text", value: name, onChange: (e) => setName(e.target.value), "data-testid": "new-name" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("label", { children: "Formato" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "presetgrid", children: FORMAT_PRESETS.map((f) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: `presetcard ${preset === f.id ? "on" : ""}`, onClick: () => setPreset(f.id), "data-testid": "preset-" + f.id, children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ratio", style: { aspectRatio: `${f.width}/${f.height}` } }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: f.label }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("em", { children: [
            f.width,
            "\xD7",
            f.height,
            " \xB7 ",
            f.ratio
          ] })
        ] }, f.id)) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
          "FPS",
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Select, { value: fps, options: FPS_OPTIONS.map((f) => ({ value: f, label: `${f} fps` })), onChange: setFps })
        ] }),
        dirty && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "warn", children: "O projeto atual tem altera\xE7\xF5es n\xE3o salvas." })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: close, children: "Cancelar" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn primary", "data-testid": "create-project", onClick: () => newProject(preset, fps, name || "Projeto sem t\xEDtulo"), children: "Criar projeto" })
      ] })
    ] });
  }
  function OpenDialog() {
    const [items2, setItems] = (0, import_react5.useState)(null);
    const [manual, setManual] = (0, import_react5.useState)("");
    (0, import_react5.useEffect)(() => {
      host.listProjects().then(setItems).catch((e) => toast(e.message, "error"));
    }, []);
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Shell, { title: "Abrir projeto", onClose: close, testId: "open-dialog", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "openlist", children: [
        items2 === null && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "muted", children: "Carregando\u2026" }),
        items2?.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "muted", children: "Nenhum projeto salvo ainda na pasta de projetos." }),
        items2?.map((it) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: "openitem", onClick: () => openPath(it.path), "data-testid": "open-item", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "scenes", size: 16 }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: it.name }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "muted small", children: new Date(it.mtime).toLocaleString() })
        ] }, it.path))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "form", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
        "Ou informe o caminho de um arquivo .rafa",
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { className: "text", value: manual, placeholder: "/caminho/Projeto.rafa", onChange: (e) => setManual(e.target.value), onKeyDown: (e) => e.key === "Enter" && manual && openPath(manual) })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: close, children: "Cancelar" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn primary", disabled: !manual, onClick: () => openPath(manual), children: "Abrir" })
      ] })
    ] });
  }
  function SaveAsDialog() {
    const project = useStore((s) => s.project);
    const [name, setName] = (0, import_react5.useState)(project.name);
    const [dir, setDir] = (0, import_react5.useState)("");
    (0, import_react5.useEffect)(() => {
      host.defaultPaths().then((p) => setDir(p.projects));
    }, []);
    const clean = name.replace(/[\\/:*?"<>|]+/g, "").trim();
    const doSave = () => clean && dir && saveTo(`${dir}/${clean}.rafa`);
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Shell, { title: "Salvar projeto como", onClose: close, testId: "saveas-dialog", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "form", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
          "Nome do arquivo",
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { className: "text", autoFocus: true, value: name, onChange: (e) => setName(e.target.value), onKeyDown: (e) => e.key === "Enter" && doSave(), "data-testid": "saveas-name" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("p", { className: "muted small", children: [
          "Ser\xE1 salvo em: ",
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("code", { children: [
            dir,
            "/",
            clean || "\u2026",
            ".rafa"
          ] }),
          " (assets em ",
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("code", { children: [
            clean,
            "_assets"
          ] }),
          ")"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: close, children: "Cancelar" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn primary", disabled: !clean, onClick: doSave, "data-testid": "saveas-confirm", children: "Salvar" })
      ] })
    ] });
  }
  function ExportDialog() {
    const project = useStore((s) => s.project);
    const assetsDir = useStore((s) => s.assetsDir);
    const [quality, setQuality] = (0, import_react5.useState)("alta");
    const [resolution, setResolution] = (0, import_react5.useState)(1);
    const [name, setName] = (0, import_react5.useState)(project.name);
    const [outPath, setOutPath] = (0, import_react5.useState)();
    const [jobId, setJobId] = (0, import_react5.useState)(null);
    const [ffmpeg, setFfmpeg] = (0, import_react5.useState)(null);
    const { jobs: jobs2 } = useQueue();
    const job = jobs2.find((j) => j.id === jobId);
    const st = project.settings;
    const preset = FORMAT_PRESETS.find((f) => f.id === st.presetId);
    (0, import_react5.useEffect)(() => {
      host.systemInfo().then((i) => setFfmpeg(i.ffmpeg)).catch(() => setFfmpeg(null));
    }, []);
    const phase = !job ? "setup" : job.status === "queued" || job.status === "running" ? "running" : job.status === "done" ? "done" : job.status === "error" ? "error" : "setup";
    const prog = job?.progress;
    const result = job?.result;
    const big = st.width * st.height * resolution * resolution > 3840 * 2160 * 0.99;
    function start(background) {
      stop();
      const j = enqueue(project, assetsDir, { name: name || "video", outPath, quality, resolution });
      if (background) {
        toast("Adicionado \xE0 fila de exporta\xE7\xE3o.");
        close();
        return;
      }
      setJobId(j.id);
    }
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Shell, { title: "Exportar v\xEDdeo", onClose: phase === "running" ? void 0 : close, wide: true, testId: "export-dialog", children: [
      phase === "setup" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "form", children: [
          ffmpeg && !ffmpeg.found && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "errbox", children: [
            "FFmpeg n\xE3o encontrado \u2014 a exporta\xE7\xE3o n\xE3o vai funcionar. ",
            ffmpeg.help
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("label", { children: "Formato do projeto" }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "presetgrid six", children: FORMAT_PRESETS.map((f) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: `presetcard ${st.presetId === f.id ? "on" : ""}`, onClick: () => setProjectSettings(f.id), "data-testid": "export-preset-" + f.id, children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ratio", style: { aspectRatio: `${f.width}/${f.height}` } }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: f.label }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("em", { children: [
              f.width,
              "\xD7",
              f.height
            ] })
          ] }, f.id)) }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "formrow", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
              "Nome do arquivo",
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { className: "text", value: name, onChange: (e) => setName(e.target.value), "data-testid": "export-name" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
              "FPS",
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Select, { value: st.fps, options: FPS_OPTIONS.map((f) => ({ value: f, label: `${f} fps` })), onChange: (v) => setProjectSettings(st.presetId, v) })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "formrow", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
              "Qualidade",
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Select, { value: quality, options: [{ value: "alta", label: "Alta (CRF 18)" }, { value: "media", label: "M\xE9dia (CRF 21)" }, { value: "rapida", label: "R\xE1pida (CRF 24)" }], onChange: setQuality })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { children: [
              "Resolu\xE7\xE3o",
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Select, { value: resolution, options: [{ value: 1, label: `${st.width}\xD7${st.height} (completa)` }, { value: 0.5, label: `${st.width / 2}\xD7${st.height / 2} (rascunho)` }], onChange: setResolution, testId: "export-resolution" })
            ] })
          ] }),
          big && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "muted small", children: "4K usa bastante mem\xF3ria e leva mais tempo; o editor continua utiliz\xE1vel enquanto exporta." }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("p", { className: "muted small", children: [
            "MP4 \xB7 H.264 \xB7 yuv420p \xB7 AAC 48 kHz \xB7 faststart \u2014 compat\xEDvel com ",
            preset?.label || "redes sociais",
            ". Dura\xE7\xE3o: ",
            totalDuration(project).toFixed(2),
            "s \xB7 ",
            totalFrames(project),
            " quadros."
          ] }),
          host.nativeDialogs ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "formrow", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: "btn small", onClick: async () => {
              const p = await host.pickExportPath(name);
              if (p) setOutPath(p);
            }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "folder", size: 13 }),
              " Escolher local\u2026"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("code", { className: "small", children: outPath || "Pasta padr\xE3o: RafaStudio/Exportacoes" })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("p", { className: "muted small", children: [
            "Destino: pasta ",
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("code", { children: "RafaStudio/Exportacoes" }),
            " na sua pasta pessoal."
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: close, children: "Cancelar" }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: "btn", onClick: () => start(true), "data-testid": "export-enqueue", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "queue", size: 14 }),
            " Adicionar \xE0 fila"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: "btn primary", onClick: () => start(false), "data-testid": "export-start", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "export", size: 14 }),
            " Exportar MP4"
          ] })
        ] })
      ] }),
      phase === "running" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "exporting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "bigpct", "data-testid": "export-percent", children: [
          prog?.percent ?? 0,
          "%"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "bar", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { width: (prog?.percent ?? 0) + "%" } }) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "muted small", children: job?.status === "queued" ? "Aguardando na fila\u2026" : prog ? `${prog.stage || ""} \xB7 quadro ${prog.frame} de ${prog.total} \xB7 ${prog.elapsed.toFixed(1)}s decorridos \xB7 ~${Math.ceil(prog.eta)}s restantes` : "Preparando\u2026" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "milestones", children: [0, 25, 50, 75, 100].map((m) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: (prog?.percent ?? 0) >= m ? "on" : "", children: [
          m,
          "%"
        ] }, m)) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: () => job && cancelJob(job.id), children: "Cancelar exporta\xE7\xE3o" }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: close, children: "Continuar editando" })
        ] })
      ] }),
      phase === "done" && result && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "exportdone", "data-testid": "export-done", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ok", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "check", size: 18 }),
          " Exporta\xE7\xE3o conclu\xEDda"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("video", { className: "resultvideo", src: host.assetUrl(result.outPath.replace(/[\\/][^\\/]+$/, ""), result.outPath.split(/[\\/]/).pop()), controls: true }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { children: "Arquivo salvo em:" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("code", { className: "outpath", "data-testid": "export-path", children: result.outPath }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("p", { className: "muted small", children: [
          result.width,
          "\xD7",
          result.height,
          " \xB7 ",
          formatBytes(result.size),
          " \xB7 ",
          result.frames,
          " quadros \xB7 ",
          result.encoder,
          " \xB7 \xE1udio ",
          result.audio ? "mixado" : "silencioso",
          " \xB7 ",
          result.seconds.toFixed(1),
          "s"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: "btn", onClick: async () => {
            const ok = await host.revealFile(result.outPath);
            if (!ok) toast("Abra manualmente: " + result.outPath);
          }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "reveal", size: 13 }),
            " Mostrar na pasta"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn primary", onClick: close, children: "Fechar" })
        ] })
      ] }),
      phase === "error" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "warn", children: "Falha na exporta\xE7\xE3o:" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("pre", { className: "errbox", children: job?.error }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: close, children: "Fechar" }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn primary", onClick: () => setJobId(null), children: "Tentar de novo" })
        ] })
      ] })
    ] });
  }
  function QueueDialog() {
    const { jobs: jobs2, history: history2 } = useQueue();
    (0, import_react5.useEffect)(() => {
      loadHistory();
    }, []);
    const statusLabel = { queued: "Na fila", running: "Exportando", done: "Conclu\xEDdo", error: "Erro", cancelled: "Cancelado" };
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Shell, { title: "Fila de exporta\xE7\xE3o", onClose: close, wide: true, testId: "queue-dialog", children: [
      !jobs2.length && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "muted", children: "Nenhuma exporta\xE7\xE3o nesta sess\xE3o." }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "queuelist", children: jobs2.map((j) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: `qitem ${j.status}`, "data-testid": "queue-item", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "qhead", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: j.name }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: `qstatus ${j.status}`, children: statusLabel[j.status] })
        ] }),
        j.status === "running" && j.progress && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "bar", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { width: j.progress.percent + "%" } }) }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: "muted small", children: [
            j.progress.percent,
            "% \xB7 quadro ",
            j.progress.frame,
            "/",
            j.progress.total,
            " \xB7 ~",
            Math.ceil(j.progress.eta),
            "s restantes"
          ] })
        ] }),
        j.status === "error" && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "warn", children: j.error }),
        j.result && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("code", { className: "small", children: j.result.outPath }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "btnrow", children: [
          (j.status === "queued" || j.status === "running") && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn small", onClick: () => cancelJob(j.id), "data-testid": "queue-cancel", children: "Cancelar" }),
          j.result && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { className: "btn small", onClick: () => host.revealFile(j.result.outPath), children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "reveal", size: 12 }),
            " Abrir pasta"
          ] })
        ] })
      ] }, j.id)) }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("h5", { className: "subhead", children: "Hist\xF3rico" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "queuelist history", "data-testid": "export-history", children: [
        !history2.length && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "muted small", children: "Vazio." }),
        history2.slice(0, 30).map((h) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "hitem", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: `qstatus ${h.status}`, children: statusLabel[h.status] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: h.name }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: "muted small", children: [
            h.width,
            "\xD7",
            h.height,
            " \xB7 ",
            h.duration.toFixed(1),
            "s",
            h.size ? " \xB7 " + formatBytes(h.size) : "",
            " \xB7 ",
            new Date(h.finishedAt).toLocaleString()
          ] }),
          h.outPath && h.status === "done" && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "mini", "data-tip": "Mostrar na pasta", onClick: () => host.revealFile(h.outPath).catch(() => toast("Arquivo n\xE3o encontrado.")), children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Icon, { name: "reveal", size: 12 }) })
        ] }, h.id + h.finishedAt))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("footer", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: () => {
          clearFinished();
        }, children: "Limpar conclu\xEDdos" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn", onClick: async () => {
          await host.clearExportHistory();
          loadHistory();
        }, children: "Limpar hist\xF3rico" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { className: "btn primary", onClick: close, children: "Fechar" })
      ] })
    ] });
  }

  // src/ui/Preview.tsx
  var import_react6 = __toESM(require_react());
  var import_jsx_runtime6 = __toESM(require_jsx_runtime());
  var QUALITY_SCALE = { high: 1, medium: 0.6, low: 0.35 };
  function corners(it) {
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => applyMatrix(it.m, x * it.w / 2, y * it.h / 2));
  }
  function bbox(it) {
    const c = corners(it);
    const xs = c.map((p) => p.x), ys = c.map((p) => p.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  }
  function handlesOf(it, u) {
    const pt = (x, y) => applyMatrix(it.m, x * it.w / 2, y * it.h / 2);
    const hs = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) hs.push({ kind: "scale", ...pt(x, y) });
    hs.push({ kind: "sx", ...pt(1, 0) }, { kind: "sx", ...pt(-1, 0) }, { kind: "sy", ...pt(0, 1) }, { kind: "sy", ...pt(0, -1) });
    const top = pt(0, -1), center = pt(0, 0);
    const d = Math.hypot(top.x - center.x, top.y - center.y) || 1;
    hs.push({ kind: "rotate", x: top.x + (top.x - center.x) / d * 28 * u, y: top.y + (top.y - center.y) / d * 28 * u });
    return hs;
  }
  function Preview() {
    const project = useStore((s) => s.project);
    const time = useStore((s) => s.time);
    const playing2 = useStore((s) => s.playing);
    const assetsDir = useStore((s) => s.assetsDir);
    const selectedId = useStore((s) => s.selection.clipId);
    const cameraSel = useStore((s) => s.selection.cameraSceneId);
    const quality = useStore((s) => s.previewQuality);
    const wrapRef = (0, import_react6.useRef)(null);
    const canvasRef = (0, import_react6.useRef)(null);
    const overlayRef = (0, import_react6.useRef)(null);
    const [box, setBox] = (0, import_react6.useState)({ w: 300, h: 500 });
    const [tick, setTick] = (0, import_react6.useState)(0);
    const [guides, setGuides] = (0, import_react6.useState)(true);
    const [snapGuides, setSnapGuides] = (0, import_react6.useState)([]);
    const snapRef = (0, import_react6.useRef)([]);
    snapRef.current = snapGuides;
    const [renderMs, setRenderMs] = (0, import_react6.useState)(0);
    const { width: W, height: H, fps } = project.settings;
    (0, import_react6.useEffect)(() => onAssetLoaded(() => setTick((t) => t + 1)), []);
    (0, import_react6.useLayoutEffect)(() => {
      const el = wrapRef.current;
      const ro = new ResizeObserver(() => {
        const r = el.getBoundingClientRect();
        const scale = Math.min((r.width - 40) / W, (r.height - 40) / H);
        setBox({ w: Math.max(40, Math.floor(W * scale)), h: Math.max(40, Math.floor(H * scale)) });
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [W, H]);
    (0, import_react6.useEffect)(() => {
      const cv = canvasRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      let q = quality === "auto" ? playing2 ? 0.75 : 1 : QUALITY_SCALE[quality];
      q = Math.min(q, 1);
      const pw = Math.max(16, Math.round(box.w * dpr * q)), ph = Math.max(16, Math.round(box.h * dpr * q));
      if (cv.width !== pw || cv.height !== ph) {
        cv.width = pw;
        cv.height = ph;
      }
      const ctx2 = cv.getContext("2d");
      const k = pw / W;
      const t0 = performance.now();
      const items2 = renderFrame(ctx2, project, time, {
        pixelScale: k,
        getImage: makeGetter(project.assets, assetsDir),
        getVideoFrame: getVideoFrameGetter(project.assets, assetsDir, playing2),
        placeholders: true,
        lowQuality: quality === "low"
      });
      setDrawn(items2);
      setRenderMs(performance.now() - t0);
      drawOverlay(items2);
    }, [project, time, assetsDir, box, tick, selectedId, playing2, guides, W, snapGuides, quality]);
    function drawOverlay(items2) {
      const ov = overlayRef.current, cv = canvasRef.current, stage = wrapRef.current;
      if (!ov || !cv || !stage) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const sr = stage.getBoundingClientRect(), cr = cv.getBoundingClientRect();
      if (ov.width !== Math.round(sr.width * dpr) || ov.height !== Math.round(sr.height * dpr)) {
        ov.width = Math.round(sr.width * dpr);
        ov.height = Math.round(sr.height * dpr);
      }
      const o = ov.getContext("2d");
      o.setTransform(1, 0, 0, 1, 0, 0);
      o.clearRect(0, 0, ov.width, ov.height);
      const sc = cr.width / W;
      o.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (cr.left - sr.left), dpr * (cr.top - sr.top));
      const u = 1 / sc;
      if (guides) {
        o.strokeStyle = "rgba(255,255,255,0.14)";
        o.lineWidth = u;
        o.setLineDash([8 * u, 7 * u]);
        o.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
        o.setLineDash([]);
      }
      for (const g of snapRef.current) {
        o.strokeStyle = "#ff4fd8";
        o.lineWidth = 1.2 * u;
        o.beginPath();
        if (g.axis === "x") {
          o.moveTo(g.pos, -20 * u);
          o.lineTo(g.pos, H + 20 * u);
        } else {
          o.moveTo(-20 * u, g.pos);
          o.lineTo(W + 20 * u, g.pos);
        }
        o.stroke();
      }
      const it = items2.find((d) => d.clipId === getState().selection.clipId);
      if (!it || getState().playing) return;
      const cs = corners(it);
      o.strokeStyle = "#7c5cff";
      o.lineWidth = 1.5 * u;
      o.beginPath();
      cs.forEach((p, i) => i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y));
      o.closePath();
      o.stroke();
      const hs = handlesOf(it, u);
      const top = applyMatrix(it.m, 0, -it.h / 2);
      const rot = hs[hs.length - 1];
      o.beginPath();
      o.moveTo(top.x, top.y);
      o.lineTo(rot.x, rot.y);
      o.stroke();
      for (const hh of hs) {
        o.fillStyle = hh.kind === "rotate" ? "#2ee6d6" : "#fff";
        o.beginPath();
        if (hh.kind === "rotate") o.arc(hh.x, hh.y, 5 * u, 0, Math.PI * 2);
        else o.rect(hh.x - 4.5 * u, hh.y - 4.5 * u, 9 * u, 9 * u);
        o.fill();
        o.stroke();
      }
    }
    function toFrame(clientX, clientY) {
      const r = canvasRef.current.getBoundingClientRect();
      return { x: (clientX - r.left) / r.width * W, y: (clientY - r.top) / r.height * H };
    }
    function drag(e, onMove, onUp) {
      const target = e.currentTarget;
      target.setPointerCapture(e.pointerId);
      const move = (ev) => onMove(toFrame(ev.clientX, ev.clientY), ev);
      const up = () => {
        target.removeEventListener("pointermove", move);
        target.removeEventListener("pointerup", up);
        endMerge();
        onUp?.();
      };
      target.addEventListener("pointermove", move);
      target.addEventListener("pointerup", up);
    }
    function onPointerDown(e) {
      if (e.button !== 0) return;
      stop();
      const pt = toFrame(e.clientX, e.clientY);
      const u = W / box.w;
      const st = getState();
      const drawn = allDrawn();
      const selItem = drawn.find((d) => d.clipId === st.selection.clipId);
      if (selItem) {
        const h = handlesOf(selItem, u).find((hh) => Math.hypot(hh.x - pt.x, hh.y - pt.y) <= 9 * u);
        if (h) return startTransform(e, selItem, h, pt);
      }
      const id = hitTest(drawn, pt.x, pt.y);
      if (!id && st.selection.cameraSceneId) return startCameraPan(e, pt);
      select({ clipId: id });
      if (!id) return;
      const f = findClip(st.project, id);
      const track = f && st.project.tracks.find((t) => t.id === f.clip.trackId);
      if (!f || track?.locked) return;
      startMove(e, drawn.find((d) => d.clipId === id), pt);
    }
    function clipCtx(id) {
      const st = getState();
      const f = findClip(st.project, id);
      return { f, lt: st.time - f.sceneStart - f.clip.start };
    }
    function startMove(e, it, p0) {
      const { f, lt } = clipCtx(it.clipId);
      const v0x = valueAt(f.clip, "x", lt), v0y = valueAt(f.clip, "y", lt);
      const b0 = bbox(it);
      const u = W / box.w;
      const others = allDrawn().filter((d) => d.clipId !== it.clipId).map(bbox);
      const xs = [0, W / 2, W, ...others.flatMap((o) => [o.minX, (o.minX + o.maxX) / 2, o.maxX])];
      const ys = [0, H / 2, H, ...others.flatMap((o) => [o.minY, (o.minY + o.maxY) / 2, o.maxY])];
      const key = "drag-" + it.clipId + Math.random();
      drag(e, (p, ev) => {
        let dx = p.x - p0.x, dy = p.y - p0.y;
        const g = [];
        if (!ev.altKey) {
          const cand = (vals, edges) => {
            let best = null;
            for (const e2 of edges) for (const v of vals) {
              const d = v - e2;
              if (Math.abs(d) < 7 * u && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: v };
            }
            return best;
          };
          const bx = cand(xs, [b0.minX + dx, (b0.minX + b0.maxX) / 2 + dx, b0.maxX + dx]);
          const by = cand(ys, [b0.minY + dy, (b0.minY + b0.maxY) / 2 + dy, b0.maxY + dy]);
          if (bx) {
            dx += bx.d;
            g.push({ axis: "x", pos: bx.at });
          }
          if (by) {
            dy += by.d;
            g.push({ axis: "y", pos: by.at });
          }
        }
        if (ev.shiftKey) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        setSnapGuides(g);
        const w = invertPoint(it.pm, it.pm[4] + dx, it.pm[5] + dy);
        commit("Mover", (pr) => {
          const c = findClip(pr, it.clipId).clip;
          setPropAt(c, "x", lt, Math.round(v0x + w.x), pr.settings.fps);
          setPropAt(c, "y", lt, Math.round(v0y + w.y), pr.settings.fps);
        }, { merge: key });
      }, () => setSnapGuides([]));
    }
    function startTransform(e, it, h, p0) {
      const { f, lt } = clipCtx(it.clipId);
      const c0 = applyMatrix(it.m, 0, 0);
      const s0 = valueAt(f.clip, "scale", lt), sx0 = valueAt(f.clip, "scaleX", lt), sy0 = valueAt(f.clip, "scaleY", lt), r0 = valueAt(f.clip, "rotation", lt);
      const l0 = invertPoint(it.m, p0.x, p0.y);
      const d0 = Math.hypot(p0.x - c0.x, p0.y - c0.y) || 1;
      const a0 = Math.atan2(p0.y - c0.y, p0.x - c0.x);
      const key = "xf-" + it.clipId + Math.random();
      drag(e, (p, ev) => {
        commit(h.kind === "rotate" ? "Girar" : "Redimensionar", (pr) => {
          const c = findClip(pr, it.clipId).clip;
          const fpsP = pr.settings.fps;
          if (h.kind === "scale") {
            let s = s0 * (Math.hypot(p.x - c0.x, p.y - c0.y) / d0);
            if (ev.shiftKey) s = Math.round(s / 5) * 5;
            setPropAt(c, "scale", lt, Math.max(1, Math.round(s * 10) / 10), fpsP);
          } else if (h.kind === "sx" || h.kind === "sy") {
            const l = invertPoint(it.m, p.x, p.y);
            const ratio = h.kind === "sx" ? Math.abs(l.x) / (Math.abs(l0.x) || 1) : Math.abs(l.y) / (Math.abs(l0.y) || 1);
            const base = h.kind === "sx" ? sx0 : sy0;
            setPropAt(c, h.kind === "sx" ? "scaleX" : "scaleY", lt, Math.max(1, Math.round(base * ratio * 10) / 10), fpsP);
          } else {
            let r = r0 + (Math.atan2(p.y - c0.y, p.x - c0.x) - a0) * 180 / Math.PI;
            if (ev.shiftKey) r = Math.round(r / 15) * 15;
            setPropAt(c, "rotation", lt, Math.round(r * 10) / 10, fpsP);
          }
        }, { merge: key });
      });
    }
    function startCameraPan(e, p0) {
      const st = getState();
      const sceneId = st.selection.cameraSceneId;
      const idx = st.project.scenes.findIndex((s) => s.id === sceneId);
      const starts = st.project.scenes.slice(0, idx).reduce((a, s) => a + s.duration, 0);
      const lt = Math.min(st.project.scenes[idx].duration, Math.max(0, st.time - starts));
      const cam = cameraOf(st.project.scenes[idx]);
      const x0 = valueAt(cam, "x", lt), y0 = valueAt(cam, "y", lt), z = valueAt(cam, "zoom", lt) / 100;
      const key = "campan" + Math.random();
      drag(e, (p) => {
        commit("Mover c\xE2mera", (pr) => {
          const sc = pr.scenes.find((s) => s.id === sceneId);
          const c = cameraOf(sc);
          setPropAt(c, "x", lt, Math.round(x0 - (p.x - p0.x) / z), pr.settings.fps);
          setPropAt(c, "y", lt, Math.round(y0 - (p.y - p0.y) / z), pr.settings.fps);
        }, { merge: key });
      });
    }
    const total = totalDuration(project);
    const frame = Math.min(totalFrames(project), Math.round(time * fps));
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "preview", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: `stage ${cameraSel ? "campan" : ""}`, ref: wrapRef, onPointerDown, "data-testid": "stage", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("canvas", { ref: canvasRef, "data-testid": "preview-canvas", style: { width: box.w, height: box.h } }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("canvas", { ref: overlayRef, className: "overlay" }),
        cameraSel && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "stagebadge", children: "C\xE2mera selecionada \xB7 arraste para mover a c\xE2mera" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "transport", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "tgroup", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(IconButton, { icon: "toStart", tip: "In\xEDcio (Home)", onClick: () => {
            stop();
            seek(0);
          }, testId: "btn-start" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(IconButton, { icon: "left", tip: "Quadro anterior (\u2190)", onClick: () => stepFrames(-1) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(IconButton, { icon: playing2 ? "pause" : "play", tip: "Play/Pause (Espa\xE7o)", onClick: togglePlay, className: "playbtn", size: 18, testId: "btn-play" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(IconButton, { icon: "right", tip: "Pr\xF3ximo quadro (\u2192)", onClick: () => stepFrames(1) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(IconButton, { icon: "toEnd", tip: "Final (End)", onClick: () => {
            stop();
            seek(total);
          }, testId: "btn-end" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "input",
          {
            className: "scrubber",
            type: "range",
            min: 0,
            max: total,
            step: 1 / fps,
            value: time,
            "data-testid": "time-slider",
            onChange: (e) => {
              stop();
              seek(parseFloat(e.target.value));
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "timecode", "data-testid": "timecode", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: formatTime(time, fps) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
            " / ",
            formatTime(total, fps)
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("em", { "data-testid": "frame-counter", children: [
            "Quadro ",
            frame,
            " / ",
            totalFrames(project)
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "rendertime", "data-tip": "Tempo para desenhar o quadro atual", children: [
          renderMs.toFixed(0),
          " ms"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Select, { value: quality, options: [{ value: "auto", label: "Pr\xE9via: auto" }, { value: "high", label: "Pr\xE9via: alta" }, { value: "medium", label: "Pr\xE9via: m\xE9dia" }, { value: "low", label: "Pr\xE9via: baixa" }], onChange: (v) => setState({ previewQuality: v }) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(IconButton, { icon: "layers", tip: "Guias de \xE1rea segura", active: guides, onClick: () => setGuides(!guides) })
      ] })
    ] });
  }

  // src/ui/Sidebar.tsx
  var import_react8 = __toESM(require_react());

  // src/ui/MediaPanels.tsx
  var import_react7 = __toESM(require_react());
  var import_jsx_runtime7 = __toESM(require_jsx_runtime());
  function AudioPanel() {
    const project = useStore((s) => s.project);
    const [text, setText] = (0, import_react7.useState)("Hoje vamos descobrir 5 fatos assustadores sobre o oceano.");
    const [voices, setVoices] = (0, import_react7.useState)(null);
    const [voice, setVoice] = (0, import_react7.useState)("");
    const [rate, setRate] = (0, import_react7.useState)(100);
    const [pitch, setPitch] = (0, import_react7.useState)(0);
    const [volume, setVolume] = (0, import_react7.useState)(100);
    const [captions, setCaptions] = (0, import_react7.useState)(true);
    const [busy, setBusy] = (0, import_react7.useState)(false);
    const [rec, setRec] = (0, import_react7.useState)(false);
    const [role, setRole] = (0, import_react7.useState)("music");
    (0, import_react7.useEffect)(() => {
      host.ttsVoices().then((v) => {
        setVoices(v);
        const pt = v.voices.find((x) => /pt/i.test(x.lang));
        setVoice((pt || v.voices[0])?.id || "");
      }).catch(() => setVoices({ engine: null, voices: [], help: "Servi\xE7o de voz indispon\xEDvel." }));
    }, []);
    const audios = project.assets.filter((a) => a.kind === "audio");
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "panelhead", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "\xC1udio e voz" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "pad", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h5", { className: "subhead", style: { marginTop: 0 }, children: "Narra\xE7\xE3o (texto para voz)" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("textarea", { className: "textarea", rows: 3, value: text, onChange: (e) => setText(e.target.value), "data-testid": "tts-text" }),
        voices && !voices.engine && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "warn", children: voices.help }),
        voices?.engine && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Voz", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Select, { value: voice, options: voices.voices.map((v) => ({ value: v.id, label: `${v.name}${v.lang ? " \xB7 " + v.lang : ""}` })), onChange: setVoice, testId: "tts-voice" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Velocidade", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(NumberField, { value: rate, min: 50, max: 200, unit: "%", onChange: (v) => setRate(v) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Tom", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(NumberField, { value: pitch, min: -50, max: 50, unit: "%", onChange: (v) => setPitch(v) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Volume", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(NumberField, { value: volume, min: 0, max: 100, unit: "%", onChange: (v) => setVolume(v) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { className: "check", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { type: "checkbox", checked: captions, onChange: (e) => setCaptions(e.target.checked) }),
            " criar legendas sincronizadas"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "btnrow", style: { marginTop: 8 }, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              className: "btn primary small",
              disabled: busy || !text.trim(),
              "data-testid": "tts-generate",
              onClick: async () => {
                setBusy(true);
                await generateVoice({ text, voice, rate: rate / 100, pitch, volume, withCaptions: captions });
                setBusy(false);
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Icon, { name: "audio", size: 13 }),
                " ",
                busy ? "Gerando\u2026" : "Gerar narra\xE7\xE3o"
              ]
            }
          ) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("p", { className: "hint", children: [
            "Mecanismo: ",
            voices.engine === "windows" ? "vozes do Windows" : voices.engine === "mac" ? "vozes do macOS" : voices.engine,
            ". Roda offline. Outros mecanismos (Piper, APIs) entram como providers."
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h5", { className: "subhead", children: "Gravar voz" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { className: `btn small ${rec ? "danger" : ""}`, "data-testid": "rec-toggle", onClick: async () => {
          if (!rec) {
            if (await startRecording()) setRec(true);
          } else {
            setRec(false);
            const id = await stopRecording();
            if (id) toast("Grava\xE7\xE3o adicionada na faixa de voz", "success");
          }
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Icon, { name: "mic", size: 13 }),
          " ",
          rec ? "Parar e adicionar" : "Gravar do microfone"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h5", { className: "subhead", children: "Sons do projeto" }),
        !audios.length && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "muted small", children: "Importe MP3, WAV, OGG, AAC ou M4A na aba Assets (ou arraste para a janela)." }),
        audios.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Adicionar em", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Select, { value: role, options: Object.keys(AUDIO_ROLE_LABEL).map((r) => ({ value: r, label: AUDIO_ROLE_LABEL[r] })), onChange: setRole }) }),
        audios.map((a) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { className: "openitem", style: { width: "100%", marginBottom: 4 }, onClick: () => addMediaToTimeline(a.id, role), "data-testid": "audio-item", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Icon, { name: "audio", size: 14 }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("b", { children: a.name }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "muted small", children: [
            a.duration?.toFixed(1),
            "s"
          ] })
        ] }, a.id))
      ] })
    ] });
  }
  function CaptionsPanel() {
    const project = useStore((s) => s.project);
    const [text, setText] = (0, import_react7.useState)("");
    const [mode, setMode] = (0, import_react7.useState)("all");
    const [perCaption, setPerCaption] = (0, import_react7.useState)(3);
    const [style, setStyle] = (0, import_react7.useState)("shorts");
    const [busy, setBusy] = (0, import_react7.useState)(false);
    const starts = sceneStarts(project);
    const audioClips = project.scenes.flatMap((s) => s.clips.filter((c) => c.type === "audio" || c.type === "video"));
    const captionIds = project.scenes.flatMap((s) => s.clips.filter((c) => c.type === "subtitle").map((c) => c.id));
    const options = [
      { value: "all", label: "V\xEDdeo inteiro (tempo dividido igualmente)" },
      ...project.scenes.map((s, i) => ({ value: "scene:" + i, label: `Cena ${i + 1} (${starts[i].toFixed(1)}s\u2013${(starts[i] + s.duration).toFixed(1)}s)` })),
      ...audioClips.filter((c) => c.type === "audio").map((c) => ({ value: "audio:" + c.id, label: `Sincronizar com: ${c.name}` }))
    ];
    async function run() {
      setBusy(true);
      let o = { text, wordsPerCaption: perCaption, styleId: style, replace: true };
      if (mode.startsWith("audio:")) o = { ...o, audioClipId: mode.slice(6) };
      else if (mode.startsWith("scene:")) {
        const i = Number(mode.slice(6));
        o = { ...o, start: starts[i], end: starts[i] + project.scenes[i].duration };
      } else o = { ...o, start: 0, end: totalDuration(project) };
      await generateCaptions(o);
      setBusy(false);
    }
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "panelhead", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "Legendas" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "pad", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { className: "btn small", onClick: () => addCaption(), "data-testid": "caption-add", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Icon, { name: "plus", size: 12 }),
          " Legenda manual no cursor"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h5", { className: "subhead", children: "Gerar a partir do roteiro" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("textarea", { className: "textarea", rows: 4, placeholder: "Cole aqui o texto falado no v\xEDdeo\u2026", value: text, onChange: (e) => setText(e.target.value), "data-testid": "caption-script" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Tempo", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Select, { value: mode, options, onChange: setMode, testId: "caption-mode" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Palavras", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(NumberField, { value: perCaption, min: 1, max: 12, unit: "por legenda", onChange: (v) => setPerCaption(v) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Row, { label: "Estilo", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Select, { value: style, options: CAPTION_STYLES.map((c) => ({ value: c.id, label: c.label })), onChange: setStyle, testId: "caption-style" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "btnrow", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { className: "btn primary small", disabled: busy || !text.trim(), onClick: run, "data-testid": "caption-generate", children: busy ? "Analisando \xE1udio\u2026" : "Gerar legendas" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "hint", children: 'Com "Sincronizar com", o FFmpeg detecta onde h\xE1 fala (pulando sil\xEAncios) e as palavras s\xE3o distribu\xEDdas nesses trechos. Reconhecimento autom\xE1tico de fala (texto a partir do \xE1udio) entra com um provider de STT (Fase 8.1).' }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h5", { className: "subhead", children: "Arquivos SRT" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "btnrow", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { className: "btn small", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Icon, { name: "upload", size: 12 }),
            " Importar SRT",
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { type: "file", accept: ".srt", hidden: true, "data-testid": "srt-input", onChange: (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) importFiles([f]);
            } })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { className: "btn small", disabled: !captionIds.length, onClick: () => {
            const blob = new Blob([exportSrt(project)], { type: "application/x-subrip" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = (project.name || "legendas") + ".srt";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
          }, "data-testid": "srt-export", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Icon, { name: "export", size: 12 }),
            " Exportar SRT"
          ] })
        ] }),
        captionIds.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("h5", { className: "subhead", children: [
            "Aplicar estilo a todas (",
            captionIds.length,
            ")"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "chips", children: CAPTION_STYLES.map((c) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { className: "chip", onClick: () => applyCaptionStyle(captionIds, c.id), children: c.label }, c.id)) })
        ] })
      ] })
    ] });
  }

  // src/ui/Sidebar.tsx
  var import_jsx_runtime8 = __toESM(require_jsx_runtime());
  var NAV = [
    { id: "scenes", icon: "scenes", label: "Cenas" },
    { id: "assets", icon: "image", label: "Assets" },
    { id: "text", icon: "text", label: "Texto" },
    { id: "camera", icon: "camera", label: "C\xE2mera" },
    { id: "effects", icon: "effects", label: "Efeitos" },
    { id: "particles", icon: "particles", label: "Part\xEDculas" },
    { id: "audio", icon: "audio", label: "\xC1udio" },
    { id: "captions", icon: "captions", label: "Legendas" },
    { id: "system", icon: "cpu", label: "Sistema" }
  ];
  function Sidebar() {
    const panel = useStore((s) => s.panel);
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "sidebar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("nav", { className: "rail", children: NAV.map((n) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: `railbtn ${panel === n.id ? "on" : ""}`, onClick: () => setState({ panel: n.id }), "data-tip": n.label, "data-testid": "nav-" + n.id, children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: n.icon, size: 18 }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: n.label })
      ] }, n.id)) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "panel", children: [
        panel === "scenes" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(ScenesPanel, {}),
        panel === "assets" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(AssetsPanel, {}),
        panel === "text" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(TextPanel, {}),
        panel === "camera" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CameraPanel, {}),
        panel === "effects" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(EffectsPanel, {}),
        panel === "particles" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(ParticlesPanel, {}),
        panel === "audio" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(AudioPanel, {}),
        panel === "captions" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CaptionsPanel, {}),
        panel === "system" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(SystemPanel, {})
      ] })
    ] });
  }
  function SceneThumb({ project, scene, start }) {
    const ref = (0, import_react8.useRef)(null);
    const assetsDir = useStore((s) => s.assetsDir);
    (0, import_react8.useEffect)(() => {
      const cv = ref.current;
      const k = 64 / project.settings.height;
      cv.width = Math.round(project.settings.width * k);
      cv.height = 64;
      const t = start + Math.min(scene.duration * 0.5, 1.5);
      const id = requestAnimationFrame(() => renderFrame(cv.getContext("2d"), project, t, { pixelScale: k, getImage: makeGetter(project.assets, assetsDir), placeholders: true }));
      return () => cancelAnimationFrame(id);
    }, [project, scene, start, assetsDir]);
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("canvas", { ref, className: "scenethumb" });
  }
  function ScenesPanel() {
    const project = useStore((s) => s.project);
    const sel = useStore((s) => s.selection.sceneId);
    const starts = sceneStarts(project);
    const [dragIdx, setDragIdx] = (0, import_react8.useState)(null);
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "panelhead", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "Cenas" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "headbtns", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(IconButton, { icon: "plus", tip: "Nova cena", onClick: addSceneAfterSelected, testId: "btn-add-scene" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(IconButton, { icon: "copy", tip: "Duplicar cena", onClick: () => {
            select({ clipId: null });
            duplicateSelection();
          }, disabled: !sel }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(IconButton, { icon: "trash", tip: "Excluir cena", onClick: () => sel && requestDeleteScene(sel), disabled: !sel || project.scenes.length < 2 })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "list", "data-testid": "scene-list", children: project.scenes.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
        "div",
        {
          className: `sceneitem ${sel === s.id ? "sel" : ""} ${dragIdx === i ? "dragging" : ""}`,
          draggable: true,
          onDragStart: () => setDragIdx(i),
          onDragOver: (e) => e.preventDefault(),
          onDrop: () => {
            if (dragIdx !== null && dragIdx !== i) commit("Reordenar cenas", (p) => moveScene(p, dragIdx, i));
            setDragIdx(null);
          },
          onDragEnd: () => setDragIdx(null),
          onClick: () => {
            stop();
            select({ sceneId: s.id, clipId: null });
            seek(starts[i]);
          },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(SceneThumb, { project, scene: s, start: starts[i] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "sceneinfo", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("b", { children: [
                i + 1,
                ". ",
                s.name
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("span", { className: "muted small", children: [
                starts[i].toFixed(1),
                "s \u2013 ",
                (starts[i] + s.duration).toFixed(1),
                "s \xB7 ",
                s.clips.length,
                " elem."
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "scenebtns", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { className: "mini", "data-tip": "Mover para cima", disabled: i === 0, onClick: (e) => {
                e.stopPropagation();
                commit("Reordenar cenas", (p) => moveScene(p, i, i - 1));
              }, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "up", size: 12 }) }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { className: "mini", "data-tip": "Mover para baixo", disabled: i === project.scenes.length - 1, onClick: (e) => {
                e.stopPropagation();
                commit("Reordenar cenas", (p) => moveScene(p, i, i + 1));
              }, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "down", size: 12 }) })
            ] })
          ]
        },
        s.id
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "hint", children: "Arraste para reordenar. A dura\xE7\xE3o pode ser ajustada no Inspector ou arrastando a borda da cena na timeline." })
    ] });
  }
  function AssetThumb({ asset }) {
    const assetsDir = useStore((s) => s.assetsDir);
    if (asset.kind === "image") return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("img", { className: "athumb", src: host.assetUrl(assetsDir, asset.file), alt: "", draggable: false });
    if (asset.kind === "video") return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "athumb vthumb", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("video", { src: host.assetUrl(assetsDir, asset.file) + "#t=0.3", muted: true, preload: "metadata" }),
      asset.duration ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("em", { children: [
        asset.duration.toFixed(1),
        "s"
      ] }) : null
    ] });
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "athumb icon", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: asset.kind, size: 22 }),
      asset.duration ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("em", { children: [
        asset.duration.toFixed(1),
        "s"
      ] }) : null
    ] });
  }
  function AssetsPanel() {
    const project = useStore((s) => s.project);
    const selId = useStore((s) => s.selection.assetId);
    const assetsDir = useStore((s) => s.assetsDir);
    const [folder, setFolder] = (0, import_react8.useState)("*");
    const [newFolder, setNewFolder] = (0, import_react8.useState)(null);
    const inputRef = (0, import_react8.useRef)(null);
    const list = project.assets.filter((a) => folder === "*" || a.folder === folder);
    const sel = project.assets.find((a) => a.id === selId);
    const updAsset = (label, fn, merge) => commit(label, (p) => fn(p.assets.find((a) => a.id === selId)), { merge });
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "panelhead", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "Assets" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "headbtns", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(IconButton, { icon: "upload", tip: "Importar arquivos", onClick: () => inputRef.current?.click(), testId: "btn-import" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(IconButton, { icon: "folder", tip: "Nova pasta", onClick: () => setNewFolder("") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
          "input",
          {
            ref: inputRef,
            type: "file",
            multiple: true,
            accept: ACCEPTED_EXTENSIONS,
            hidden: true,
            "data-testid": "file-input",
            onChange: (e) => {
              const fs = Array.from(e.target.files || []);
              e.target.value = "";
              importFiles(fs, folder === "*" ? "" : folder);
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "folders", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: `chip ${folder === "*" ? "on" : ""}`, onClick: () => setFolder("*"), children: [
          "Todos (",
          project.assets.length,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { className: `chip ${folder === "" ? "on" : ""}`, onClick: () => setFolder(""), children: "Sem pasta" }),
        project.assetFolders.map((f) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: `chip ${folder === f ? "on" : ""}`, onClick: () => setFolder(f), children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "folder", size: 11 }),
          " ",
          f
        ] }, f)),
        newFolder !== null && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
          "input",
          {
            className: "text small",
            autoFocus: true,
            placeholder: "Nome da pasta",
            value: newFolder,
            onChange: (e) => setNewFolder(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter" && newFolder.trim()) {
                const n = newFolder.trim();
                if (!project.assetFolders.includes(n)) commit("Nova pasta", (p) => {
                  p.assetFolders.push(n);
                });
                setFolder(n);
                setNewFolder(null);
              }
              if (e.key === "Escape") setNewFolder(null);
            },
            onBlur: () => setNewFolder(null)
          }
        )
      ] }),
      list.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dropzone", onClick: () => inputRef.current?.click(), children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "upload", size: 26 }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: "Arraste arquivos para c\xE1" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "ou clique para importar" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "muted small", children: "PNG JPG WEBP SVG GIF \xB7 MP4 MOV WEBM AVI MKV \xB7 MP3 WAV OGG AAC M4A \xB7 SRT" })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "assetgrid", "data-testid": "asset-grid", children: list.map((a) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
        "div",
        {
          className: `asset ${selId === a.id ? "sel" : ""}`,
          onClick: () => select({ assetId: a.id }),
          onDoubleClick: () => a.kind === "image" ? addImageToTimeline(a.id) : addMediaToTimeline(a.id),
          "data-testid": "asset",
          title: "Clique duplo para colocar na timeline",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(AssetThumb, { asset: a }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "aname", children: a.name })
          ]
        },
        a.id
      )) }),
      sel && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "assetdetail", "data-testid": "asset-detail", children: [
        sel.kind === "video" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("video", { src: host.assetUrl(assetsDir, sel.file), controls: true, muted: true, className: "mediaprev" }),
        sel.kind === "audio" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("audio", { src: host.assetUrl(assetsDir, sel.file), controls: true, className: "mediaprev" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("input", { className: "text", value: sel.name, onChange: (e) => updAsset("Renomear asset", (a) => {
          a.name = e.target.value;
        }, "aname" + sel.id), "aria-label": "Nome do asset" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "muted small", children: [
          sel.kind.toUpperCase(),
          " \xB7 ",
          formatBytes(sel.size),
          sel.width ? ` \xB7 ${sel.width}\xD7${sel.height}` : "",
          sel.duration ? ` \xB7 ${sel.duration.toFixed(1)}s` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Select, { value: sel.folder, options: [{ value: "", label: "Sem pasta" }, ...project.assetFolders.map((f) => ({ value: f, label: f }))], onChange: (v) => updAsset("Mover para pasta", (a) => {
          a.folder = v;
        }) }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "btnrow", children: [
          sel.kind === "image" && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "btn primary small", onClick: () => addImageToTimeline(sel.id), "data-testid": "btn-add-to-timeline", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "plus", size: 13 }),
            " Colocar na timeline"
          ] }),
          sel.kind === "video" && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "btn primary small", onClick: () => addMediaToTimeline(sel.id), "data-testid": "btn-add-to-timeline", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "plus", size: 13 }),
            " Colocar na timeline"
          ] }),
          sel.kind === "audio" && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "btn primary small", onClick: () => addMediaToTimeline(sel.id, "music"), "data-testid": "btn-add-music", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "audio", size: 13 }),
              " Como m\xFAsica"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { className: "btn small", onClick: () => addMediaToTimeline(sel.id, "voice"), "data-testid": "btn-add-voice", children: "Voz" }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { className: "btn small", onClick: () => addMediaToTimeline(sel.id, "sfx"), "data-testid": "btn-add-sfx", children: "Efeito" }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { className: "btn small", onClick: () => addMediaToTimeline(sel.id, "ambient"), children: "Ambiente" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "btn small danger", onClick: () => requestDeleteAsset(sel.id), children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "trash", size: 13 }),
            " Excluir"
          ] })
        ] })
      ] })
    ] });
  }
  function TextPanel() {
    const [text, setText] = (0, import_react8.useState)("Seu texto aqui");
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "panelhead", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "Texto" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "pad", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("textarea", { className: "textarea", rows: 3, value: text, onChange: (e) => setText(e.target.value), "data-testid": "new-text" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "hint", children: "Escolha um estilo para adicionar o texto no cursor da timeline:" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "textpresets", children: TEXT_STYLE_PRESETS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "textpreset", onClick: () => addText(p.id, text || "Texto"), "data-testid": "add-text-" + p.id, children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { style: {
            fontFamily: p.style.font,
            fontWeight: p.style.bold ? 700 : 400,
            fontStyle: p.style.italic ? "italic" : "normal",
            color: p.style.color,
            background: p.style.boxColor || "transparent",
            padding: p.style.boxColor ? "2px 8px" : 0,
            borderRadius: 4,
            WebkitTextStroke: p.style.strokeWidth ? `1px ${p.style.strokeColor}` : void 0
          }, children: "Aa" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("em", { children: p.label })
        ] }, p.id)) })
      ] })
    ] });
  }
  function webglGpu() {
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      if (!gl) return null;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    } catch {
      return null;
    }
  }
  function SystemPanel() {
    const [info, setInfo] = (0, import_react8.useState)(null);
    const [paths, setPaths] = (0, import_react8.useState)(null);
    const [err, setErr] = (0, import_react8.useState)("");
    (0, import_react8.useEffect)(() => {
      host.systemInfo().then(setInfo).catch((e) => setErr(e.message));
      host.defaultPaths().then(setPaths).catch(() => {
      });
    }, []);
    const gpu = info?.gpu || info?.electronGpu || webglGpu();
    const rows = info ? [
      ["CPU", `${info.cpu} \xB7 ${info.cores} n\xFAcleos`, true],
      ["RAM", `${(info.ramTotalMB / 1024).toFixed(1)} GB (livre ${(info.ramFreeMB / 1024).toFixed(1)} GB)`, true],
      ["GPU", gpu || "n\xE3o detectada", !!gpu],
      ["VRAM", info.vramMB ? `${(info.vramMB / 1024).toFixed(1)} GB` : "n\xE3o detectada", !!info.vramMB],
      ["FFmpeg", info.ffmpeg.found ? `${info.ffmpeg.version} \xB7 ${info.ffmpeg.hasX264 ? "H.264" : "sem H.264 (usa MPEG-4)"}` : "n\xE3o encontrado \u2014 exporta\xE7\xE3o indispon\xEDvel", info.ffmpeg.found],
      ["Sistema", info.platform, true]
    ] : [];
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "panelhead", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "Recursos do sistema" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "pad", children: [
        err && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "warn", children: err }),
        !info && !err && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "muted", children: "Detectando\u2026" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "sysgrid", "data-testid": "system-info", children: rows.map(([k, v, ok]) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "sysrow", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: `dot ${ok ? "ok" : "no"}` }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: k }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: v })
        ] }, k)) }),
        paths && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("h5", { className: "subhead", children: "Pastas" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "paths", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: "Projetos" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("code", { children: paths.projects })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: "Exporta\xE7\xF5es" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("code", { children: paths.exports })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: "Plugins" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("code", { children: paths.plugins })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "hint", children: "A detec\xE7\xE3o de GPU/VRAM ser\xE1 usada para escolher modelos de IA locais (Fase 5)." })
      ] })
    ] });
  }
  function CameraPanel() {
    const project = useStore((s) => s.project);
    const time = useStore((s) => s.time);
    const { scene, index } = sceneAt(project, time);
    const starts = sceneStarts(project);
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "panelhead", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "C\xE2mera virtual" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "pad", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("p", { className: "hint", style: { margin: "0 0 10px" }, children: [
          "Cada cena tem a sua c\xE2mera (posi\xE7\xE3o, zoom, rota\xE7\xE3o e tremor, todos com keyframes). Aplicando \xE0 cena ",
          index + 1,
          ": ",
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: scene.name })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "presetgrid2", children: CAMERA_PRESETS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "textpreset", onClick: () => cameraPreset(scene.id, p.id), "data-testid": "panel-cam-" + p.id, children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "camera", size: 20 }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("em", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: p.label }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("br", {}),
            p.hint
          ] })
        ] }, p.id)) }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("h5", { className: "subhead", children: "Cenas" }),
        project.scenes.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "openitem", style: { width: "100%", marginBottom: 4 }, onClick: () => {
          stop();
          seek(starts[i]);
          select({ cameraSceneId: s.id });
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "camera", size: 14 }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("b", { children: [
            i + 1,
            ". ",
            s.name
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "muted small", children: Object.keys(s.camera.keyframes).length ? "animada" : "fixa" })
        ] }, s.id))
      ] })
    ] });
  }
  function EffectsPanel() {
    const project = useStore((s) => s.project);
    const time = useStore((s) => s.time);
    const clipId = useStore((s) => s.selection.clipId);
    const clip = findClip(project, clipId)?.clip;
    const { scene, index } = sceneAt(project, time);
    const target = clip && clip.type !== "audio" ? { clipId: clip.id } : { sceneId: scene.id };
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "panelhead", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "Efeitos" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "pad", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("p", { className: "hint", style: { margin: "0 0 10px" }, children: [
          "Clique para aplicar ",
          clip ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
            "ao clipe ",
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: clip.name })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
            "\xE0 cena ",
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { children: scene.name }),
            " inteira"
          ] }),
          ". Ajuste os par\xE2metros no Inspector."
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "presetgrid2", children: EFFECTS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "fxbtn", onClick: () => {
          addEffect(target, d.type);
          if ("sceneId" in target) select({ sceneId: scene.id, clipId: null });
        }, "data-testid": "panel-fx-" + d.type, children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "effects", size: 14 }),
          " ",
          d.label
        ] }, d.type)) }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("h5", { className: "subhead", children: [
          "Transi\xE7\xE3o de entrada da cena ",
          index + 1
        ] }),
        index === 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "muted small", children: "A primeira cena n\xE3o tem transi\xE7\xE3o. Posicione o cursor em outra cena." }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "presetgrid2", children: TRANSITIONS.map((t) => /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { className: `fxbtn ${scene.transition.type === t.id ? "on" : ""}`, onClick: () => setTransition(scene.id, t.id), "data-testid": "panel-tr-" + t.id, children: t.label }, t.id)) })
      ] })
    ] });
  }
  function ParticlesPanel() {
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "panelhead", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "Part\xEDculas" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "pad", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "hint", style: { margin: "0 0 10px" }, children: "Adiciona um emissor na cena do cursor. Quantidade, velocidade, tamanho, dura\xE7\xE3o, dire\xE7\xE3o, gravidade e dispers\xE3o ficam no Inspector." }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "presetgrid2", children: PARTICLE_PRESETS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "textpreset", onClick: () => addParticles(p.id), "data-testid": "add-particles-" + p.id, children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Icon, { name: "particles", size: 22 }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("em", { children: p.label })
        ] }, p.id)) })
      ] })
    ] });
  }

  // src/ui/Timeline.tsx
  var import_react10 = __toESM(require_react());

  // src/ui/Waveform.tsx
  var import_react9 = __toESM(require_react());
  var import_jsx_runtime9 = __toESM(require_jsx_runtime());
  function Waveform({ clip, width }) {
    const ref = (0, import_react9.useRef)(null);
    const assetsDir = useStore((s) => s.assetsDir);
    const asset = useStore((s) => s.project.assets.find((a) => a.id === clip.assetId));
    const [tick, setTick] = (0, import_react9.useState)(0);
    (0, import_react9.useEffect)(() => onAudioLoaded(() => setTick((t) => t + 1)), []);
    (0, import_react9.useEffect)(() => {
      const cv = ref.current;
      if (!cv || !asset) return;
      const peaks = peaksFor(assetsDir, asset);
      const w = Math.min(8e3, Math.max(1, Math.round(width))), h = 30;
      cv.width = w;
      cv.height = h;
      const x = cv.getContext("2d");
      x.clearRect(0, 0, w, h);
      if (!peaks) return;
      x.fillStyle = "rgba(210,255,240,0.75)";
      const vol = Math.min(2, clip.volume / 100);
      for (let px = 0; px < w; px++) {
        const t = clip.trimIn + px / w * clip.duration;
        const i = Math.floor(t * PEAKS_PER_SEC);
        const v = i < peaks.length ? Math.min(1, peaks[i] * vol) : 0;
        const bh = Math.max(1, v * (h - 2));
        x.fillRect(px, (h - bh) / 2, 1, bh);
      }
    }, [asset, assetsDir, clip.trimIn, clip.duration, clip.volume, width, tick]);
    return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("canvas", { ref, className: "waveform", "data-testid": "waveform" });
  }

  // src/ui/Timeline.tsx
  var import_jsx_runtime10 = __toESM(require_jsx_runtime());
  var HEADER_W = 168;
  var ICON = { text: "text", particles: "particles", image: "image", video: "video", audio: "audio", subtitle: "captions" };
  var STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60];
  function snapTargets(p, excludeId, time) {
    const out = [time, ...sceneStarts(p), totalDuration(p)];
    const starts = sceneStarts(p);
    p.scenes.forEach((s, i) => s.clips.forEach((c) => {
      if (c.id !== excludeId) out.push(starts[i] + c.start, starts[i] + c.start + c.duration);
    }));
    return out;
  }
  function snap(v, targets, pxPerSec) {
    let best = v, bestD = 8 / pxPerSec;
    for (const t of targets) {
      const d = Math.abs(t - v);
      if (d < bestD) {
        best = t;
        bestD = d;
      }
    }
    return best;
  }
  function Timeline() {
    const project = useStore((s) => s.project);
    const time = useStore((s) => s.time);
    const zoom = useStore((s) => s.zoom);
    const selection = useStore((s) => s.selection);
    const scrollRef = (0, import_react10.useRef)(null);
    const [snapOn, setSnapOn] = (0, import_react10.useState)(true);
    const total = totalDuration(project);
    const starts = sceneStarts(project);
    const contentW = Math.max(total * zoom + 240, 400);
    const fps = project.settings.fps;
    const step = STEPS.find((s) => s * zoom >= 70) || 60;
    const ticks = [];
    for (let t = 0; t <= total + step * 3; t += step) ticks.push(round3(t));
    (0, import_react10.useEffect)(() => {
      const el = scrollRef.current;
      const onWheel = (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const z = getState().zoom;
        setState({ zoom: Math.min(400, Math.max(10, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))) });
      };
      el.addEventListener("wheel", onWheel, { passive: false });
      return () => el.removeEventListener("wheel", onWheel);
    }, []);
    (0, import_react10.useEffect)(() => {
      const el = scrollRef.current;
      if (!el || !getState().playing) return;
      const x = time * zoom + HEADER_W;
      if (x > el.scrollLeft + el.clientWidth - 40) el.scrollLeft = x - HEADER_W - 40;
    }, [time, zoom]);
    function xToTime(clientX) {
      const el = scrollRef.current;
      const r = el.getBoundingClientRect();
      return Math.max(0, (clientX - r.left - HEADER_W + el.scrollLeft) / zoom);
    }
    function onRulerDown(e) {
      stop();
      seek(xToTime(e.clientX));
      const move = (ev) => seek(xToTime(ev.clientX));
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    }
    function onClipDown(e, clip, sceneStart, mode) {
      e.stopPropagation();
      if (e.button !== 0) return;
      stop();
      select({ clipId: clip.id });
      const track = project.tracks.find((t) => t.id === clip.trackId);
      if (track?.locked) {
        toast("Faixa bloqueada.");
        return;
      }
      const x0 = e.clientX;
      const g0 = sceneStart + clip.start;
      const key = "tl-" + mode + clip.id + Math.random();
      let moved = false;
      const targets = snapTargets(project, clip.id, getState().time);
      const move = (ev) => {
        const dt = (ev.clientX - x0) / zoom;
        if (!moved && Math.abs(ev.clientX - x0) < 3) return;
        moved = true;
        if (mode === "move") {
          let ns = Math.max(0, g0 + dt);
          if (snapOn) {
            const a = snap(ns, targets, zoom);
            const b = snap(ns + clip.duration, targets, zoom) - clip.duration;
            ns = Math.abs(a - ns) <= Math.abs(b - ns) ? a : b;
          }
          const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-track]");
          const trackId = el?.dataset.track;
          commit("Mover clipe", (p) => moveClip(p, clip.id, round3(ns), trackId), { merge: key });
        } else {
          let t = mode === "end" ? g0 + clip.duration + dt : g0 + dt;
          if (snapOn) t = snap(t, targets, zoom);
          commit("Ajustar dura\xE7\xE3o", (p) => trimClip(p, clip.id, mode, t), { merge: key });
        }
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        endMerge();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    }
    function onSceneEdgeDown(e, sceneId, startT) {
      e.stopPropagation();
      const key = "scene-dur" + Math.random();
      const move = (ev) => {
        const d = Math.round((xToTime(ev.clientX) - startT) * fps) / fps;
        commit("Dura\xE7\xE3o da cena", (p) => {
          const s = p.scenes.find((x) => x.id === sceneId);
          if (s) setSceneDuration(s, d);
        }, { merge: key });
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        endMerge();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    }
    function onKeyDown(e, owner, t) {
      e.stopPropagation();
      if (e.button !== 0) return;
      stop();
      selectKey(owner, t);
      const x0 = e.clientX;
      const key = "kfmove" + Math.random();
      let cur = t;
      const move = (ev) => {
        if (Math.abs(ev.clientX - x0) < 3) return;
        const to = Math.max(0, t + (ev.clientX - x0) / zoom);
        moveKeys(owner, cur, to, key);
        cur = Math.round(to * fps) / fps;
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        endMerge();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    }
    const sel = findClip(project, selection.clipId);
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "timeline", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tl-toolbar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "tl-title", children: "Timeline" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "image", label: "Faixa", tip: "Nova faixa de imagem", onClick: () => addTrack("image") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "text", label: "Faixa", tip: "Nova faixa de texto", onClick: () => addTrack("text") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "particles", label: "Faixa", tip: "Nova faixa de part\xEDculas", onClick: () => addTrack("particles") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "video", label: "Faixa", tip: "Nova faixa de v\xEDdeo", onClick: () => addTrack("video") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "captions", label: "Faixa", tip: "Nova faixa de legendas", onClick: () => addTrack("subtitle") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "audio", label: "Faixa", tip: "Nova faixa de \xE1udio", onClick: () => addTrack("audio") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "sep" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "scissors", tip: "Cortar no cursor (Ctrl+B)", onClick: splitAtPlayhead, disabled: !sel, testId: "btn-split" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "copy", tip: "Duplicar (Ctrl+D)", onClick: duplicateSelection, disabled: !sel }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "trash", tip: "Excluir (Delete)", onClick: deleteSelection, disabled: !sel }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "magnet", tip: "\xCDm\xE3 (alinha \xE0s bordas e ao cursor)", active: snapOn, onClick: () => setSnapOn(!snapOn) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "grow" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "zoomOut", tip: "Diminuir zoom (Ctrl + roda)", onClick: () => setState({ zoom: Math.max(10, zoom / 1.3) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("input", { className: "zoomslider", type: "range", min: 10, max: 400, value: zoom, onChange: (e) => setState({ zoom: Number(e.target.value) }), "aria-label": "Zoom da timeline" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(IconButton, { icon: "zoomIn", tip: "Aumentar zoom (Ctrl + roda)", onClick: () => setState({ zoom: Math.min(400, zoom * 1.3) }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "tl-scroll", ref: scrollRef, "data-testid": "timeline", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tl-inner", style: { width: contentW + HEADER_W }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tl-row tl-ruler", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "tl-head sticky", children: "Tempo" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "tl-lane", onPointerDown: onRulerDown, "data-testid": "ruler", children: ticks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "tick", style: { left: t * zoom }, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: t >= 60 ? `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}` : `${t}s` }) }, t)) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tl-row tl-scenes", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tl-head sticky", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: "scenes", size: 14 }),
            " Cenas"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "tl-lane", children: project.scenes.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
            "div",
            {
              className: `scene-block ${selection.sceneId === s.id ? "sel" : ""}`,
              style: { left: starts[i] * zoom, width: s.duration * zoom },
              onPointerDown: (e) => {
                e.stopPropagation();
                stop();
                select({ sceneId: s.id, clipId: null });
                seek(starts[i]);
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { children: [
                  i + 1,
                  ". ",
                  s.name
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("em", { children: [
                  s.duration.toFixed(1),
                  "s"
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "edge right", onPointerDown: (e) => onSceneEdgeDown(e, s.id, starts[i]), "data-tip": "Arraste para mudar a dura\xE7\xE3o da cena" })
              ]
            },
            s.id
          )) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tl-row tl-camera", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tl-head sticky", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: "camera", size: 14 }),
            " C\xE2mera"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "tl-lane", children: project.scenes.map((s, i) => {
            const cam = cameraOf(s);
            const keys = allKeyTimes(cam);
            const animated = keys.length > 0 || s.camera.transform.zoom !== 100 || s.camera.transform.shake > 0 || s.camera.transform.x !== 0 || s.camera.transform.y !== 0 || s.camera.transform.rotation !== 0;
            return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "div",
              {
                className: `cam-block ${selection.cameraSceneId === s.id ? "sel" : ""} ${animated ? "active" : ""}`,
                style: { left: starts[i] * zoom, width: s.duration * zoom },
                "data-testid": "cam-block",
                onPointerDown: (e) => {
                  e.stopPropagation();
                  stop();
                  select({ cameraSceneId: s.id });
                  if (time < starts[i] || time > starts[i] + s.duration) seek(starts[i]);
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "clipname", children: animated ? "C\xE2mera animada" : "C\xE2mera fixa" }),
                  keys.map((k) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                    "span",
                    {
                      className: `kf ${selection.key?.owner === "cam:" + s.id && Math.abs(selection.key.t - k) < 0.5 / fps ? "sel" : ""}`,
                      style: { left: k * zoom - 5 },
                      "data-testid": "cam-kf",
                      onPointerDown: (e) => onKeyDown(e, "cam:" + s.id, k)
                    },
                    k
                  ))
                ]
              },
              s.id
            );
          }) })
        ] }),
        project.tracks.map((tr, ti) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: `tl-row track ${tr.hidden || tr.muted ? "hidden" : ""} ${tr.kind === "audio" ? "audiorow" : ""}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(TrackHeader, { trackId: tr.id, index: ti }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "div",
            {
              className: "tl-lane",
              "data-track": tr.id,
              "data-testid": "track-" + tr.kind,
              onPointerDown: (e) => {
                stop();
                select({ clipId: null });
                seek(xToTime(e.clientX));
              },
              children: project.scenes.map((s, si) => s.clips.filter((c) => c.trackId === tr.id).map((c) => {
                const keys = allKeyTimes(c);
                return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                  "div",
                  {
                    className: `clip ${c.type} ${selection.clipId === c.id ? "sel" : ""}`,
                    style: { left: (starts[si] + c.start) * zoom, width: Math.max(6, c.duration * zoom) },
                    onPointerDown: (e) => onClipDown(e, c, starts[si], "move"),
                    "data-testid": "clip",
                    "data-clip": c.id,
                    title: `${c.name} \u2014 ${c.duration.toFixed(2)}s`,
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "edge left", onPointerDown: (e) => onClipDown(e, c, starts[si], "start") }),
                      c.type === "audio" && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Waveform, { clip: c, width: Math.max(6, c.duration * zoom) }),
                      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "clipname", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: ICON[c.type], size: 12 }),
                        c.type === "text" || c.type === "subtitle" ? c.text.split("\n")[0] : c.name,
                        c.effects?.length ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("em", { className: "fxbadge", children: "fx" }) : null,
                        (c.type === "audio" || c.type === "video") && c.muted ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("em", { className: "fxbadge", children: "mudo" }) : null,
                        c.type === "video" && c.speed !== 1 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("em", { className: "fxbadge", children: [
                          c.speed,
                          "\xD7"
                        ] }) : null
                      ] }),
                      keys.map((k) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                        "span",
                        {
                          className: `kf ${selection.key?.owner === "clip:" + c.id && Math.abs(selection.key.t - k) < 0.5 / fps ? "sel" : ""}`,
                          style: { left: k * zoom - 5 },
                          "data-testid": "kf-diamond",
                          title: `Keyframe em ${k.toFixed(2)}s \u2014 arraste para mover`,
                          onPointerDown: (e) => onKeyDown(e, "clip:" + c.id, k)
                        },
                        k
                      )),
                      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "edge right", onPointerDown: (e) => onClipDown(e, c, starts[si], "end") })
                    ]
                  },
                  c.id
                );
              }))
            }
          )
        ] }, tr.id)),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "playhead", style: { left: HEADER_W + time * zoom } })
      ] }) })
    ] });
  }
  function TrackHeader({ trackId, index }) {
    const project = useStore((s) => s.project);
    const tr = project.tracks.find((t) => t.id === trackId);
    const [editing, setEditing] = (0, import_react10.useState)(false);
    const count = project.scenes.reduce((n, s) => n + s.clips.filter((c) => c.trackId === trackId).length, 0);
    const upd = (label, fn) => commit(label, (p) => fn(p.tracks.find((t) => t.id === trackId)));
    const selected = useStore((s) => s.selection.trackId === trackId);
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: `tl-head sticky trackhead ${selected ? "sel" : ""}`, onPointerDown: (e) => {
      if (e.target.closest("button,input")) return;
      select({ trackId });
    }, "data-testid": "trackhead-" + tr.kind, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: ICON[tr.kind], size: 13 }),
      editing ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("input", { autoFocus: true, defaultValue: tr.name, onBlur: (e) => {
        upd("Renomear faixa", (t) => {
          t.name = e.target.value || t.name;
        });
        setEditing(false);
      }, onKeyDown: (e) => e.key === "Enter" && e.target.blur() }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "tname", onDoubleClick: () => setEditing(true), title: "Clique duplo para renomear", children: tr.name }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "tbtns", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "mini", "data-tip": "Subir camada", disabled: index === 0, onClick: () => commit("Ordem das faixas", (p) => {
          const [t] = p.tracks.splice(index, 1);
          p.tracks.splice(index - 1, 0, t);
        }), children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: "up", size: 12 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "mini", "data-tip": "Descer camada", disabled: index === project.tracks.length - 1, onClick: () => commit("Ordem das faixas", (p) => {
          const [t] = p.tracks.splice(index, 1);
          p.tracks.splice(index + 1, 0, t);
        }), children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: "down", size: 12 }) }),
        tr.kind === "audio" ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "mini", "data-tip": tr.muted ? "Ativar som" : "Silenciar faixa", onClick: () => upd("Silenciar faixa", (t) => {
          t.muted = !t.muted;
        }), "data-testid": "track-mute", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: tr.muted ? "mute" : "audio", size: 12 }) }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "mini", "data-tip": tr.hidden ? "Mostrar" : "Ocultar", onClick: () => upd("Visibilidade", (t) => {
          t.hidden = !t.hidden;
        }), children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: tr.hidden ? "eyeOff" : "eye", size: 12 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "mini", "data-tip": tr.locked ? "Desbloquear" : "Bloquear", onClick: () => upd("Bloqueio", (t) => {
          t.locked = !t.locked;
        }), children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: tr.locked ? "lock" : "unlock", size: 12 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "mini", "data-tip": "Duplicar camada", onClick: () => duplicateTrack(trackId), children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: "copy", size: 12 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "mini", "data-tip": count ? "Esvazie a faixa para exclu\xED-la" : "Excluir faixa", disabled: count > 0, onClick: () => commit("Excluir faixa", (p) => {
          p.tracks = p.tracks.filter((t) => t.id !== trackId);
        }), children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon, { name: "trash", size: 12 }) })
      ] })
    ] });
  }

  // src/ui/TopBar.tsx
  var import_react11 = __toESM(require_react());
  var import_jsx_runtime11 = __toESM(require_jsx_runtime());
  function useNow(ms) {
    const [now, setNow] = (0, import_react11.useState)(Date.now());
    (0, import_react11.useEffect)(() => {
      const id = setInterval(() => setNow(Date.now()), ms);
      return () => clearInterval(id);
    }, [ms]);
    return now;
  }
  function SaveStatus() {
    const dirty = useStore((s) => s.dirty);
    const savedAt = useStore((s) => s.savedAt);
    const path = useStore((s) => s.projectPath);
    const now = useNow(1e3);
    let text;
    if (!path) text = dirty ? "N\xE3o salvo \xB7 recupera\xE7\xE3o autom\xE1tica ativa" : "Projeto novo";
    else if (dirty) text = "Altera\xE7\xF5es pendentes\u2026";
    else if (savedAt) {
      const s = Math.max(0, Math.round((now - savedAt) / 1e3));
      text = s < 60 ? `Salvo h\xE1 ${s} segundo${s === 1 ? "" : "s"}` : `Salvo h\xE1 ${Math.round(s / 60)} min`;
    } else text = "Salvo";
    return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: `savestatus ${dirty ? "dirty" : ""}`, "data-testid": "save-status", title: path || "", children: text });
  }
  function QueueButton() {
    const { jobs: jobs2 } = useQueue();
    const active = jobs2.filter((j) => j.status === "queued" || j.status === "running");
    const running2 = jobs2.find((j) => j.status === "running");
    return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("button", { className: "queuebtn", onClick: () => setState({ modal: { kind: "queue" } }), "data-tip": "Fila e hist\xF3rico de exporta\xE7\xE3o", "data-testid": "btn-queue", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Icon, { name: "queue", size: 16 }),
      active.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "qbadge", children: running2?.progress ? running2.progress.percent + "%" : active.length })
    ] });
  }
  function TopBar() {
    const name = useStore((s) => s.project.name);
    const presetId = useStore((s) => s.project.settings.presetId);
    const canUndo = useStore((s) => s.canUndo);
    const canRedo = useStore((s) => s.canRedo);
    return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("header", { className: "topbar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "brand", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "logo", children: "R" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("b", { children: "RAFA STUDIO" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("em", { children: "AI" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "tbgroup", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(IconButton, { icon: "newFile", tip: "Novo projeto", onClick: () => setState({ modal: { kind: "new" } }), testId: "btn-new" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(IconButton, { icon: "open", tip: "Abrir projeto", onClick: openProjectDialog, testId: "btn-open" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(IconButton, { icon: "save", tip: "Salvar (Ctrl+S)", onClick: save, testId: "btn-save" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { className: "textbtn", onClick: saveAs, "data-tip": "Salvar como\u2026", children: "Salvar como" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "sep" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(IconButton, { icon: "undo", tip: "Desfazer (Ctrl+Z)", onClick: doUndo, disabled: !canUndo, testId: "btn-undo" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(IconButton, { icon: "redo", tip: "Refazer (Ctrl+Shift+Z)", onClick: doRedo, disabled: !canRedo, testId: "btn-redo" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "projname", "data-testid": "project-name", children: [
        name,
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(SaveStatus, {})
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "tbgroup right", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Select, { value: presetId, options: FORMAT_PRESETS.map((f) => ({ value: f.id, label: `${f.label} \xB7 ${f.ratio}` })), onChange: (v) => setProjectSettings(v), testId: "format-select" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(QueueButton, {}),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { className: "btn primary", onClick: () => {
          stop();
          setState({ modal: { kind: "export" } });
        }, "data-testid": "btn-export", "data-tip": "Exportar (Ctrl+E)", children: "EXPORTAR" })
      ] })
    ] });
  }

  // src/ui/App.tsx
  var import_jsx_runtime12 = __toESM(require_jsx_runtime());
  function isTyping(e) {
    const t = e.target;
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  }
  function useShortcuts() {
    (0, import_react12.useEffect)(() => {
      const onKey = (e) => {
        const mod = e.ctrlKey || e.metaKey;
        const k = e.key.toLowerCase();
        if (mod && k === "s") {
          e.preventDefault();
          save();
          return;
        }
        if (mod && k === "e") {
          e.preventDefault();
          stop();
          setState({ modal: { kind: "export" } });
          return;
        }
        if (getState().modal) {
          if (e.key === "Escape" && getState().modal?.kind !== "recovery") setState({ modal: null });
          return;
        }
        if (isTyping(e)) return;
        if (mod && k === "z" && e.shiftKey) {
          e.preventDefault();
          doRedo();
          return;
        }
        if (mod && k === "y") {
          e.preventDefault();
          doRedo();
          return;
        }
        if (mod && k === "z") {
          e.preventDefault();
          doUndo();
          return;
        }
        if (mod && k === "d") {
          e.preventDefault();
          duplicateSelection();
          return;
        }
        if (mod && k === "b") {
          e.preventDefault();
          splitAtPlayhead();
          return;
        }
        if (mod && k === "c") {
          e.preventDefault();
          copySelection();
          return;
        }
        if (mod && k === "v") {
          e.preventDefault();
          paste();
          return;
        }
        if (e.key === " ") {
          e.preventDefault();
          togglePlay();
          return;
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          deleteSelection();
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepFrames(e.shiftKey ? -10 : -1);
          return;
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          stepFrames(e.shiftKey ? 10 : 1);
          return;
        }
        if (e.key === "Home") {
          stop();
          seek(0);
          return;
        }
        if (e.key === "End") {
          stop();
          seek(totalDuration(getState().project));
          return;
        }
        if (e.key === "Escape") setState({ selection: { ...getState().selection, clipId: null, cameraSceneId: null, trackId: null, key: null } });
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, []);
  }
  function App() {
    const ready = useStore((s) => s.ready);
    const toasts = useStore((s) => s.toasts);
    const [dragOver, setDragOver] = (0, import_react12.useState)(false);
    const [timelineH, setTimelineH] = (0, import_react12.useState)(() => {
      try {
        return Number(localStorage.getItem("rafa.timelineH")) || 300;
      } catch {
        return 300;
      }
    });
    (0, import_react12.useEffect)(() => {
      try {
        localStorage.setItem("rafa.timelineH", String(timelineH));
      } catch {
      }
    }, [timelineH]);
    useShortcuts();
    (0, import_react12.useEffect)(() => {
      (async () => {
        try {
          const rec = await host.readRecovery();
          await newProject();
          if (rec && rec.json) setState({ modal: { kind: "recovery", data: rec } });
        } catch (e) {
          toast("Falha ao iniciar o servi\xE7o local: " + e.message, "error", 1e4);
        }
        setState({ ready: true });
      })();
      const id = setInterval(autosaveTick, 2e3);
      const onErr = (ev) => toast("Erro: " + ev.message, "error", 6e3);
      window.addEventListener("error", onErr);
      return () => {
        clearInterval(id);
        window.removeEventListener("error", onErr);
      };
    }, []);
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
      "div",
      {
        className: "app",
        style: { gridTemplateRows: `48px minmax(0, 1fr) 5px ${timelineH}px` },
        onDragOver: (e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDragOver(true);
          }
        },
        onDragLeave: (e) => {
          if (e.currentTarget === e.target || !e.relatedTarget) setDragOver(false);
        },
        onDrop: (e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setDragOver(false);
          importFiles(Array.from(e.dataTransfer.files));
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(TopBar, {}),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("main", { className: "workspace", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Sidebar, {}),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Preview, {}),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Inspector, {})
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "splitter", "data-tip": "Arraste para redimensionar a timeline", onPointerDown: (e) => {
            const y0 = e.clientY;
            const h0 = timelineH;
            const move = (ev) => setTimelineH(Math.max(150, Math.min(window.innerHeight - 260, h0 - (ev.clientY - y0))));
            const up = () => {
              window.removeEventListener("pointermove", move);
              window.removeEventListener("pointerup", up);
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up);
          } }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Timeline, {}),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Modals, {}),
          !ready && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "loading", children: "Iniciando Rafa Studio AI\u2026" }),
          dragOver && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "dropoverlay", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { children: "Solte para importar para os Assets" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "toasts", children: toasts.map((t) => /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: `toast ${t.kind}`, children: t.text }, t.id)) })
        ]
      }
    );
  }

  // src/main.tsx
  var import_jsx_runtime13 = __toESM(require_jsx_runtime());
  window.rafaDebug = { getState, drawn: allDrawn };
  (0, import_client.createRoot)(document.getElementById("root")).render(/* @__PURE__ */ (0, import_jsx_runtime13.jsx)(App, {}));
})();
/*! Bundled license information:

scheduler/cjs/scheduler.production.js:
  (**
   * @license React
   * scheduler.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

react/cjs/react.production.js:
  (**
   * @license React
   * react.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

react-dom/cjs/react-dom.production.js:
  (**
   * @license React
   * react-dom.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

react-dom/cjs/react-dom-client.production.js:
  (**
   * @license React
   * react-dom-client.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

react/cjs/react-jsx-runtime.production.js:
  (**
   * @license React
   * react-jsx-runtime.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)
*/
//# sourceMappingURL=app.js.map
