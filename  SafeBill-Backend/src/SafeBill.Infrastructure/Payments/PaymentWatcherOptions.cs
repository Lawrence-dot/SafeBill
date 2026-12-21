
namespace SafeBill.Infrastructure.Payments;

public class PaymentWatcherOptions
{
    public const string SectionName = "PaymentWatcher";

    public string RpcUrl { get; set; } = "https://rpc.testnet.arc.io";

    public string UsdcAddress { get; set; } =
        "0x3600000000000000000000000000000000000000";

    public int UsdcDecimals { get; set; } = 6;

    public string UsdtAddress { get; set; } =
        "0x175cdb1d338945f0d851a741ccf787d343e57952";

    public int UsdtDecimals { get; set; } = 18;

    public string FactoryAddress { get; set; } =
        "0xB2445b1f2fB462F4cF4EAdb90584ce19DBB0acfd";

    public int ChainId { get; set; } = 5042002;

    public int PollIntervalSeconds { get; set; } = 15;

    public int ConfirmationsRequired { get; set; } = 1;

    public int LookbackBlocks { get; set; } = 5000;

    public long? BackfillBlock { get; set; }

    public bool Enabled { get; set; } = true;
}
