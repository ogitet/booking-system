// ログインや会員登録の後に戻る先（?redirect=...）を取り出す。
// このサイトの中のパス（/ で始まる）だけを許可する。
// そうしないと、?redirect=https://evil.example のような URL で、ログインした直後のお客様を
// 偽サイトに連れて行けてしまう（オープンリダイレクト）
export function getSafeRedirect(searchParams: URLSearchParams, fallback = '/') {
  const redirect = searchParams.get('redirect')
  // "//evil.example" も別のサイトとして扱われるため除外する。
  // ブラウザは "\" を "/" と同じように扱うことがあり、"/\evil.example" も "//evil.example" になりうるため、"\" を含むものも除外する
  if (!redirect || !redirect.startsWith('/') || redirect.startsWith('//') || redirect.includes('\\')) {
    return fallback
  }
  return redirect
}
