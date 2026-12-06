import { saveBlob } from './save-blob';

describe('saveBlob', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('descarga el archivo con el nombre dado y no deja el enlace en la página', () => {
    vi.useFakeTimers();
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qr');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    let clicked: HTMLAnchorElement | null = null;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked = this;
    });

    const blob = new Blob(['x'], { type: 'image/png' });
    saveBlob(blob, 'qr-CER-0042.png');

    expect(create).toHaveBeenCalledWith(blob);
    expect(clicked!.download).toBe('qr-CER-0042.png');
    expect(clicked!.href).toBe('blob:qr');
    expect(document.body.contains(clicked)).toBe(false);

    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith('blob:qr');
  });
});
