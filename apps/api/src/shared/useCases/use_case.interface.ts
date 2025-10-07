import { Transaction } from 'sequelize';

export interface IUseCase<Params, Result> {
  execute(
    params: Params,
    transaction?: Transaction,
  ): PromiseLike<Result> | Promise<Result> | Result;
}
