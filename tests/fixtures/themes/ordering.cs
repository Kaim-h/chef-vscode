// SPDX-License-Identifier: GPL-3.0-only
// Compile as a .NET 8 console application (C# 12).
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace Kitchen.Orders;

public enum OrderState { Pending, Preparing, Ready, Cancelled }

public sealed record MenuItem(string Name, decimal Price);
public sealed record OrderLine(MenuItem Item, int Quantity)
{
    public decimal Subtotal => Item.Price * Quantity;
}

public interface IKitchen
{
    Task PrepareAsync(Order order, CancellationToken cancellationToken);
}

public sealed class Order
{
    private readonly List<OrderLine> lines = new();
    public int Id { get; }
    public OrderState State { get; private set; } = OrderState.Pending;
    public IReadOnlyList<OrderLine> Lines => lines.AsReadOnly();
    public decimal Total => lines.Sum(line => line.Subtotal);

    public Order(int id) => Id = id;

    public void Add(MenuItem item, int quantity)
    {
        ArgumentNullException.ThrowIfNull(item);
        if (State != OrderState.Pending)
            throw new InvalidOperationException("Order is already submitted.");
        if (quantity <= 0 || item.Price < 0)
            throw new ArgumentOutOfRangeException(nameof(quantity));
        lines.Add(new OrderLine(item, quantity));
    }

    internal void Begin()
    {
        if (State != OrderState.Pending || lines.Count == 0)
            throw new InvalidOperationException("Expected a nonempty pending order.");
        State = OrderState.Preparing;
    }

    internal void Finish(bool cancelled)
    {
        if (State != OrderState.Preparing)
            throw new InvalidOperationException("Order is not preparing.");
        State = cancelled ? OrderState.Cancelled : OrderState.Ready;
    }
}

public sealed class KitchenService : IKitchen, IDisposable
{
    private readonly SemaphoreSlim station = new(1, 1);
    public async Task PrepareAsync(Order order, CancellationToken cancellationToken)
    {
        await station.WaitAsync(cancellationToken);
        try
        {
            order.Begin();
            try
            {
                foreach (var line in order.Lines)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    Console.WriteLine($"Preparing {line.Quantity} × {line.Item.Name}");
                    await Task.Delay(20, cancellationToken);
                }
                order.Finish(false);
            }
            catch
            {
                order.Finish(true);
                throw;
            }
        }
        finally
        {
            station.Release();
        }
    }

    public void Dispose() => station.Dispose();
}

internal static class Program
{
    private static async Task<int> Main()
    {
        var menu = new Dictionary<string, MenuItem>(StringComparer.OrdinalIgnoreCase)
        {
            ["soup"] = new("Tomato soup", 6.50m),
            ["bread"] = new("Sourdough", 2.25m)
        };
        var order = new Order(101);
        order.Add(menu["soup"], 2);
        order.Add(menu["bread"], 1);
        using var kitchen = new KitchenService();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        try
        {
            await kitchen.PrepareAsync(order, timeout.Token);
            Console.WriteLine($"Order {order.Id}: {order.State}, total {order.Total:F2}");
            return 0;
        }
        catch (OperationCanceledException)
        {
            Console.Error.WriteLine("Preparation cancelled.");
            return 1;
        }
    }
}
