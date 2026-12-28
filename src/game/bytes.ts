// Na versão de arquivo único os modelos chegam como `data:`. A página que
// hospeda o jogo recusa fetch() desses endereços (connect-src), então eles são
// abertos aqui mesmo. Todo modelo embutido deve ser lido por esta função.
export async function readBytes(url: string, what: string): Promise<Uint8Array<ArrayBuffer>> {
  if (url.startsWith("data:")) {
    const raw = atob(url.slice(url.indexOf(",") + 1));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  const response = await fetch(url);
  if (!response.ok || response.headers.get("content-type")?.includes("text/html"))
    throw Error("Falha ao carregar " + what);
  return new Uint8Array(await response.arrayBuffer());
}
