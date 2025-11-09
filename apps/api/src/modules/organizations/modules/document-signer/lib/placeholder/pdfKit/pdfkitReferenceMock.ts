import PDFAbstractReference from './pdfkit/abstract_reference';

export class PDFKitReferenceMock extends PDFAbstractReference {
  constructor(index, additionalData = undefined) {
    super();
    // @ts-ignore
    this.index = index;
    if (typeof additionalData !== 'undefined') {
      Object.assign(this, additionalData);
    }
  }

  toString() {
    // @ts-ignore
    return `${this.index} 0 R`;
  }
}
