using FluentValidation;
using MediatR;

namespace SmartHospital.Application.Patients.Queries;

public sealed record GetPatientByIdQuery(Guid Id, bool IncludeArchived = false) : IRequest<PatientDto?>;
public sealed class GetPatientByIdHandler(IPatientReadService readService)
    : IRequestHandler<GetPatientByIdQuery, PatientDto?>
{
    public Task<PatientDto?> Handle(GetPatientByIdQuery request, CancellationToken cancellationToken)
        => readService.GetByIdAsync(request.Id, request.IncludeArchived, cancellationToken);
}

public sealed record SearchPatientsQuery(
    string? Search = null, int Page = 1, int PageSize = 20, bool Archived = false)
    : IRequest<PagedPatients>;

public sealed class SearchPatientsValidator : AbstractValidator<SearchPatientsQuery>
{
    public SearchPatientsValidator()
    {
        RuleFor(x => x.Page).InclusiveBetween(1, 1000000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.Search).MaximumLength(150);
    }
}

public sealed class SearchPatientsHandler(IPatientReadService readService)
    : IRequestHandler<SearchPatientsQuery, PagedPatients>
{
    public Task<PagedPatients> Handle(SearchPatientsQuery request, CancellationToken cancellationToken)
        => readService.SearchAsync(request.Search?.Trim(), request.Page, request.PageSize,
            request.Archived, cancellationToken);
}

public sealed record FindPossibleDuplicatesQuery(
    string? FullName, DateOnly? DateOfBirth, string? Phone,
    Guid? ExcludePatientId = null) : IRequest<IReadOnlyList<PossibleDuplicateDto>>;

public sealed class FindPossibleDuplicatesHandler(IPatientReadService readService)
    : IRequestHandler<FindPossibleDuplicatesQuery, IReadOnlyList<PossibleDuplicateDto>>
{
    public Task<IReadOnlyList<PossibleDuplicateDto>> Handle(
        FindPossibleDuplicatesQuery request, CancellationToken cancellationToken)
        => readService.FindPossibleDuplicatesAsync(request.FullName,
            request.DateOfBirth, request.Phone, request.ExcludePatientId, cancellationToken);
}