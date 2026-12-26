/**
 * @param {EventContext<unknown, string, Record<string, unknown>>} context
 * @returns {Promise<Response>}
 */
export async function onRequest(context) {

    try {

        const { request } = context
        const url = new URL(request.url)
        const parsedURL = url.pathname
                .replace(/^\/http-widget-proxy\/https(@SEP@|:\/\/)/, "https://")
                .replace(/^\/http-widget-proxy\/http(@SEP@|:\/\/)/, "http://")
            + url.search + url.hash
        const requestHeaders = new Headers(request.headers)
        // 禁止携带 Cookie，以防止 Cookie 泄露
        requestHeaders.delete("cookie")
        requestHeaders.delete("host")
        const response = await fetch(parsedURL, {
            method: request.method,
            headers: requestHeaders,
            body: request.body
        })
        const { headers: responseHeaders } = response
        const contentType = responseHeaders.get("content-type")
        if (contentType !== null) {
            responseHeaders.set("content-type", contentType.replace(/^text\/html/, "text/plain"))
        }
        return response

    } catch (error) {
        const errorMessage = error instanceof Error ? error.stack ?? error.message : JSON.stringify(error)
        return new Response("An error occurred while proxy the request:\n" + errorMessage, { status: 500 })
    }
}
