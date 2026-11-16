/** Upload only the parts the server has not confirmed. Each retry uses the same part number. */
export async function uploadMissingPhoneParts(take, { partBytes, missing }, reportProgress) {
  const partBlob = number => take.slice((number - 1) * partBytes, number * partBytes);
  let confirmed = take.size - missing.reduce((sum, part) => sum + partBlob(part.number).size, 0);
  reportProgress(Math.floor(100 * confirmed / take.size));
  for (const { number, url } of missing) {
    const blob = partBlob(number);
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await fetch(url, { method: 'PUT', body: blob });
        if (!result.ok) throw Error('Part upload failed (' + result.status + ')');
        break;
      } catch {
        if (attempt === 3) throw Error('Upload interrupted. Tap Send again to resume this take.');
        await new Promise(resolve => setTimeout(resolve, 500 * attempt));
      }
    }
    confirmed += blob.size;
    reportProgress(Math.floor(100 * confirmed / take.size));
  }
}
