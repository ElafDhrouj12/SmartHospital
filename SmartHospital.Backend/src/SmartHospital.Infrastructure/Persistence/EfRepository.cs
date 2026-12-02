using Microsoft.EntityFrameworkCore;
using SmartHospital.Application.Abstractions.Persistence;
using SmartHospital.Domain.Common;

namespace SmartHospital.Infrastructure.Persistence;

public sealed class EfRepository<TEntity>(HospitalDbContext dbContext) : IRepository<TEntity>
    where TEntity : BaseEntity
{
    public async Task<TEntity?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => await dbContext.Set<TEntity>().FindAsync([id], cancellationToken);

    public async Task AddAsync(TEntity entity, CancellationToken cancellationToken = default)
    {
        await dbContext.Set<TEntity>().AddAsync(entity, cancellationToken);
    }

    public void Remove(TEntity entity) => dbContext.Set<TEntity>().Remove(entity);
}