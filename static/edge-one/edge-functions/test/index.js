/**
 *
 * @param {EventContext<unknown, string, Record<string, unknown>>} __context
 * @returns {Promise<Response>}
 */
export async function onRequest(__context) {
    return new Response("200 OK")
}
