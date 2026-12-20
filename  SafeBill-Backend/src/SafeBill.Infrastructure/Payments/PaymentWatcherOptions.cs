namespace SafeBill.Infrastructure.Payments;

public class PaymentWatcherOptions
{
    public const string SectionName = "PaymentWatcher";

    public string RpcUrl { get; set; } = "";
    public string UsdcAddress { get; set; } = "";
    public int ChainId { get; set; } = 11155111;
    public int PollIntervalSeconds { get; set; } = 15;
    public int ConfirmationsRequired { get; set; } = 1;
    public int LookbackBlocks { get; set; } = 5000;
    public bool Enabled { get; set; } = true;
}