import Product from '../../src/database/models/product.model';

export const seedDefaultProducts = async () => {
  const products = [
    {
      name: 'Gestão de documentos',
      description: 'Acesso completo ao sistema de gestão de documentos',
      slug: 'gestao-de-documentos',
      price: 50.0,
      currency: 'BRL',
      isAvailable: true,
    },
    {
      name: 'Busca Inteligente',
      description: 'Acesso completo ao sistema de busca inteligente',
      slug: 'document-intelligence',
      price: 10.0,
      currency: 'BRL',
      isAvailable: true,
    },
  ];

  for (const product of products) {
    const existingProduct = await Product.findOne({
      where: { slug: product.slug },
    });
    if (existingProduct) {
      continue;
    }
    await Product.create(product);
  }
};
