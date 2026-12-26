namespace SafeBill.Application.Features.Receipts;

/// <summary>
/// Presentation-only footer treatments. They are snapshotted onto each new
/// receipt so changing a preference never changes a receipt already issued.
/// </summary>
public static class ReceiptFooterDesigns
{
    public const string None = "none";
    public const string Wave = "wave";
    public const string Arch = "arch";
    public const string Dots = "dots";
    public const string Steps = "steps";
    public const string Hatch = "hatch";

    public const int MaxFooterMessageLength = 160;

    public static readonly string[] All =
    [
        None,
        Wave,
        Arch,
        Dots,
        Steps,
        Hatch,
    ];

    public static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return None;

        var normalized = value.Trim().ToLowerInvariant();
        return All.Contains(normalized, StringComparer.Ordinal) ? normalized : None;
    }

    public static bool IsSupported(string value) =>
        All.Contains(value, StringComparer.Ordinal);
}
