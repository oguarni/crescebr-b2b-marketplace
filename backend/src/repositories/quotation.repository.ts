import { Op, Transaction } from 'sequelize';
import Quotation from '../models/Quotation';
import QuotationItem from '../models/QuotationItem';
import Product from '../models/Product';
import User from '../models/User';

const QUOTATION_INCLUDES = {
  withItems: [
    {
      model: QuotationItem,
      as: 'items',
      include: [{ model: Product, as: 'product' }],
    },
  ],
  withItemsAndUser: [
    {
      model: QuotationItem,
      as: 'items',
      include: [{ model: Product, as: 'product' }],
    },
    {
      model: User,
      as: 'user',
      attributes: [
        'id',
        'email',
        'cpf',
        'address',
        'role',
        'status',
        'companyName',
        'corporateName',
        'cnpj',
      ],
    },
  ],
};

export const quotationRepository = {
  findById: (id: number) => Quotation.findByPk(id),

  findByIdWithItems: (id: number, options?: { transaction?: Transaction }) =>
    Quotation.findByPk(id, { include: QUOTATION_INCLUDES.withItems, ...options }),

  findByIdWithItemsAndUser: (id: number) =>
    Quotation.findByPk(id, { include: QUOTATION_INCLUDES.withItemsAndUser }),

  findAllForCompany: (companyId: number) =>
    Quotation.findAll({
      where: { companyId },
      include: QUOTATION_INCLUDES.withItems,
      order: [['createdAt', 'DESC']],
    }),

  findAll: () =>
    Quotation.findAll({
      include: QUOTATION_INCLUDES.withItemsAndUser,
      order: [['createdAt', 'DESC']],
    }),

  // IDs of the quotations that contain at least one product owned by the supplier.
  findIdsForSupplier: async (supplierId: number): Promise<number[]> => {
    const supplierItems = (await QuotationItem.findAll({
      attributes: ['quotationId'],
      include: [
        {
          model: Product,
          as: 'product',
          attributes: [],
          where: { supplierId },
          required: true,
        },
      ],
      raw: true,
    })) as unknown as Array<{ quotationId: number }>;

    return [...new Set(supplierItems.map(item => item.quotationId))];
  },

  // Returns full quotations that contain at least one product owned by the supplier.
  // The supplier ownership filter is applied server-side to avoid leaking other
  // suppliers' / customers' quotation data to the client.
  findAllForSupplier: async (supplierId: number) => {
    const quotationIds = await quotationRepository.findIdsForSupplier(supplierId);

    if (quotationIds.length === 0) {
      return [];
    }

    return Quotation.findAll({
      where: { id: { [Op.in]: quotationIds } },
      include: QUOTATION_INCLUDES.withItemsAndUser,
      order: [['createdAt', 'DESC']],
    });
  },

  create: (
    data: {
      companyId: number;
      status: 'pending' | 'processed' | 'completed' | 'rejected';
      adminNotes: string | null;
      validUntil?: Date;
    },
    options?: { transaction?: Transaction }
  ) => (options ? Quotation.create(data, options) : Quotation.create(data)),

  update: (
    quotation: Quotation,
    data: Partial<{
      status: 'pending' | 'processed' | 'completed' | 'rejected';
      adminNotes: string | null;
    }>
  ) => quotation.update(data),
};
