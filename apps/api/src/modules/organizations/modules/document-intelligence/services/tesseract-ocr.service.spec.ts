import { createScheduler, createWorker } from 'tesseract.js';
import { TesseractOcrService } from './tesseract-ocr.service';

jest.mock('tesseract.js', () => ({
  createWorker: jest.fn(),
  createScheduler: jest.fn(),
}));

describe('TesseractOcrService', () => {
  const scheduler = {
    addWorker: jest.fn(),
    addJob: jest.fn(),
    terminate: jest.fn(),
  };

  beforeEach(() => {
    jest.mocked(createWorker).mockResolvedValue({} as any);
    jest.mocked(createScheduler).mockReturnValue(scheduler as any);
    scheduler.addJob.mockResolvedValue({
      data: { text: '  texto  ', confidence: 91 },
    });
    scheduler.terminate.mockResolvedValue(undefined);
  });

  it('reuses one worker for every image', async () => {
    const service = new TesseractOcrService();

    const results = await Promise.all([
      service.processImage('/tmp/a.png'),
      service.processImage('/tmp/b.png'),
      service.processImage('/tmp/c.png'),
    ]);

    expect(createWorker).toHaveBeenCalledTimes(1);
    expect(scheduler.addWorker).toHaveBeenCalledTimes(1);
    expect(scheduler.addJob).toHaveBeenCalledTimes(3);
    expect(scheduler.addJob).toHaveBeenCalledWith('recognize', '/tmp/b.png');
    expect(results[0]).toMatchObject({
      text: 'texto',
      confidence: 91,
      pageCount: 1,
    });
  });

  it('retries starting the worker after a failed start', async () => {
    jest
      .mocked(createWorker)
      .mockRejectedValueOnce(new Error('no traineddata'));
    const service = new TesseractOcrService();

    await expect(service.processImage('/tmp/a.png')).rejects.toThrow(
      'no traineddata',
    );
    await expect(service.processImage('/tmp/a.png')).resolves.toMatchObject({
      text: 'texto',
    });
    expect(createWorker).toHaveBeenCalledTimes(2);
  });

  it('terminates the worker when the module is destroyed', async () => {
    const service = new TesseractOcrService();
    await service.processImage('/tmp/a.png');

    await service.onModuleDestroy();

    expect(scheduler.terminate).toHaveBeenCalledTimes(1);
  });

  it('does not start a worker just to destroy it', async () => {
    const service = new TesseractOcrService();

    await service.onModuleDestroy();

    expect(createWorker).not.toHaveBeenCalled();
  });
});
