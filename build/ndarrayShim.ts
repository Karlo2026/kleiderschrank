// Ersatz für das Paket `ndarray`, soweit die Freistell-Bibliothek es nutzt (Daten, Form, `get`, `set`).
// Das Original baut seine Klassen mit `new Function`, was die Content Security Policy der App
// verbietet (`script-src` erlaubt nur 'wasm-unsafe-eval', kein 'unsafe-eval'). Dieser Ersatz tut
// dasselbe ohne Code aus Text. `get` und `set` werden für 1 bis 4 Achsen mit fester Stelligkeit
// gebaut, weil die Bibliothek sie millionenfach aufruft (ein allgemeiner Weg wäre viel langsamer).
export interface NdArray<T extends ArrayLike<number>> {
  data: T;
  shape: number[];
  stride: number[];
  get: (...index: number[]) => number;
  set: (...indexAndValue: number[]) => number;
}

type Writable = ArrayLike<number> & { [index: number]: number };

/** Ein mehrdimensionales Feld über einem Zahlenfeld, zeilenweise abgelegt (wie `ndarray`). */
export default function ndarray<T extends Writable>(data: T, shape: number[]): NdArray<T> {
  const stride = new Array<number>(shape.length);
  let step = 1;
  for (let axis = shape.length - 1; axis >= 0; axis--) {
    stride[axis] = step;
    step *= shape[axis] ?? 1;
  }
  const s0 = stride[0] ?? 0;
  const s1 = stride[1] ?? 0;
  const s2 = stride[2] ?? 0;
  const s3 = stride[3] ?? 0;
  const offset = (index: readonly number[]): number =>
    index.reduce((sum, value, axis) => sum + value * (stride[axis] ?? 0), 0);

  const array: NdArray<T> = {
    data,
    shape,
    stride,
    get: (...index) => data[offset(index)] ?? 0,
    set: (...indexAndValue) => {
      const value = indexAndValue[indexAndValue.length - 1] ?? 0;
      data[offset(indexAndValue.slice(0, -1))] = value;
      return value;
    },
  };
  switch (shape.length) {
    case 1:
      array.get = (i: number) => data[i * s0] ?? 0;
      array.set = (i: number, value: number) => (data[i * s0] = value);
      break;
    case 2:
      array.get = (i: number, j: number) => data[i * s0 + j * s1] ?? 0;
      array.set = (i: number, j: number, value: number) => (data[i * s0 + j * s1] = value);
      break;
    case 3:
      array.get = (i: number, j: number, k: number) => data[i * s0 + j * s1 + k * s2] ?? 0;
      array.set = (i: number, j: number, k: number, value: number) =>
        (data[i * s0 + j * s1 + k * s2] = value);
      break;
    case 4:
      array.get = (i: number, j: number, k: number, l: number) =>
        data[i * s0 + j * s1 + k * s2 + l * s3] ?? 0;
      array.set = (i: number, j: number, k: number, l: number, value: number) =>
        (data[i * s0 + j * s1 + k * s2 + l * s3] = value);
      break;
    default:
      break;
  }
  return array;
}
