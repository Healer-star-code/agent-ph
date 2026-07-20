package expo.modules.sse

import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.util.concurrent.TimeUnit

/**
 * Native SSE (Server-Sent Events) module using OkHttp's EventSource.
 *
 * React Native's fetch/XHR does not support streaming responses on Android
 * (responseText is not updated until the response completes). This module
 * bypasses that limitation by using OkHttp's native EventSource, which reads
 * the HTTP response body at the socket level and fires callbacks as chunks
 * arrive over the TCP connection.
 *
 * This is how native AI apps (ChatGPT, Doubao) achieve true token-by-token
 * streaming on Android.
 *
 * JS interface:
 *   connect(url: string): Promise<void>  - open SSE connection
 *   close(): Promise<void>               - close connection
 *   Events: onOpen, onMessage, onError, onClose
 */
class SseModule : Module() {
  private val tag = "SseModule"
  private var eventSource: EventSource? = null
  private var client: OkHttpClient? = null

  override fun definition() = ModuleDefinition {
    Name("SseNative")

    Events("onOpen", "onMessage", "onError", "onClose")

    AsyncFunction("connect") { url: String ->
      // Cancel any existing connection
      eventSource?.cancel()
      eventSource = null

      client = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.SECONDS)   // No timeout for SSE - connection stays open
        .connectTimeout(10, TimeUnit.SECONDS)
        .pingInterval(15, TimeUnit.SECONDS)  // Keep-alive ping to detect dead connections
        .build()

      val factory = EventSources.createFactory(client!!)

      val request = Request.Builder()
        .url(url)
        .header("Accept", "text/event-stream")
        .header("Cache-Control", "no-cache")
        .build()

      eventSource = factory.newEventSource(request, object : EventSourceListener() {
        override fun onOpen(es: EventSource, response: Response) {
          Log.d(tag, "SSE connected: ${response.code}")
          sendEvent("onOpen", emptyMap<String, Any>())
        }

        override fun onEvent(es: EventSource, id: String?, type: String?, data: String) {
          val params = mutableMapOf<String, Any>("data" to data)
          if (id != null) params["id"] = id
          if (type != null) params["type"] = type
          sendEvent("onMessage", params)
        }

        override fun onClosed(es: EventSource) {
          Log.d(tag, "SSE closed by server")
          sendEvent("onClose", emptyMap<String, Any>())
        }

        override fun onFailure(es: EventSource, t: Throwable?, response: Response?) {
          val code = response?.code ?: -1
          val message = t?.message ?: response?.message ?: "unknown error (HTTP $code)"
          Log.w(tag, "SSE failure: $message (HTTP $code)", t)
          sendEvent("onError", mapOf("message" to message, "code" to code))
        }
      })
    }

    AsyncFunction("close") {
      eventSource?.cancel()
      eventSource = null
      client?.dispatcher?.executorService?.shutdown()
      client?.connectionPool?.evictAll()
      client = null
    }
  }
}
