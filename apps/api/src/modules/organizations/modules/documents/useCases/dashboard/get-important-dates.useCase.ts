import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentDate from '../../../../../../database/models/document-date.model';
import Document from '../../../../../../database/models/document.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import {
  addDays,
  calendarDate,
  daysBetween,
} from '../../../../../../shared/utils/calendar-date';
import { loadDocumentVisibility } from '../../../../../../shared/utils/document-visibility.loader';

type Params = {
  organizationId: string;
  userId: string;
  type: 'upcoming' | 'overdue' | 'all';
  limit: number;
  startDate?: string;
  endDate?: string;
};

type Response = {
  dates: Array<{
    id: string;
    documentId: string;
    documentName: string;
    label: string;
    date: string;
    daysUntil: number;
    resolved: boolean;
    departments: string[];
  }>;
};

@Injectable()
export class GetImportantDatesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, userId, type, limit, startDate, endDate } = params;

    // Get user's departments
    const member = await this.memberModel.findOne({
      where: { userId, organizationId },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    const userDepartmentIds = member?.departments?.map((dept) => dept.id) || [];

    // Calendar days in São Paulo: a date due today is not overdue until the
    // day ends there (the server runs in UTC, 3 hours ahead).
    const today = calendarDate(new Date());
    const futureDate = addDays(today, 30); // próximos 30 dias

    // Build date filter based on startDate/endDate or type
    let dateFilter: any;

    // Priorizar startDate/endDate sobre type
    if (startDate && endDate) {
      dateFilter = {
        [Op.between]: [startDate, endDate],
      };
    } else if (type === 'upcoming') {
      dateFilter = {
        [Op.between]: [today, futureDate],
      };
    } else if (type === 'overdue') {
      dateFilter = { [Op.lt]: today };
    } else {
      // 'all' - não filtra por data específica
      dateFilter = undefined;
    }

    // Get dates with accessible documents
    const dates = await this.documentDateModel.findAll({
      where: {
        resolved: false,
        ...(dateFilter && { date: dateFilter }),
      },
      include: [
        {
          model: Document,
          as: 'document',
          where: { organizationId },
          required: true,
          include: [
            {
              model: OrganizationDepartment,
              as: 'departments',
              through: { attributes: [] },
              required: false,
            },
          ],
        },
      ],
      order: [
        type === 'overdue' ? ['date', 'ASC'] : ['date', 'ASC'], // mais antigas primeiro para overdue, mais próximas para upcoming
      ],
      transaction,
    });

    // Folders restrict everything below them (same rule as the documents
    // page), so a document in another department's folder stays hidden.
    const visibility = await loadDocumentVisibility(
      this.sequelize,
      organizationId,
      userId,
      transaction,
    );

    // Filter only accessible dates
    const accessibleDates = dates.filter((date) => {
      const doc = date.document;
      if (!doc) return false;
      if (!visibility.canSeeFolder(doc.folderId)) return false;
      if (doc.departments.length === 0) return true;
      return doc.departments.some((dept) =>
        userDepartmentIds.includes(dept.id),
      );
    });

    // Limit results
    const limitedDates = accessibleDates.slice(0, limit);

    // Calculate days until each date
    const result = limitedDates.map((date) => {
      // DATEONLY comes back as 'YYYY-MM-DD'
      const daysUntil = daysBetween(today, String(date.date).slice(0, 10));

      return {
        id: date.id,
        documentId: date.document.id,
        documentName: date.document.name,
        label: date.label,
        date: date.date as unknown as string,
        daysUntil,
        resolved: date.resolved,
        departments: date.document.departments.map((dept) => dept.name),
      };
    });

    return { dates: result };
  }
}
