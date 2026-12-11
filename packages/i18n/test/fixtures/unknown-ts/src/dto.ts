t('ns.a.b');
class Dto {
  @IsIn(['x'], { message: 'ns.a.missing' })
  value!: string;
}
