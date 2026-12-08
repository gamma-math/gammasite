using System;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace GamMaSite.Features.GuessWho2026;

public sealed class GuessWhoDbContext(DbContextOptions<GuessWhoDbContext> options) : DbContext(options)
{
    public DbSet<GameTeam> Teams => Set<GameTeam>();
    public DbSet<GameQuestion> Questions => Set<GameQuestion>();
    public DbSet<GameAnswer> Answers => Set<GameAnswer>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<GameTeam>().ToTable("gw2026_teams").HasKey(x => x.Id);
        model.Entity<GameQuestion>().ToTable("gw2026_questions").HasKey(x => x.Id);
        model.Entity<GameAnswer>().ToTable("gw2026_answers").HasKey(x => x.Id);
        model.Entity<GameTeam>().Property(x => x.IsAdmin).HasConversion<byte>();
        model.Entity<GameAnswer>().Property(x => x.IsCorrect).HasConversion<byte>();
        model.Entity<GameAnswer>().Property(x => x.RequestId).HasColumnType("char(36)");
        foreach (var entity in model.Model.GetEntityTypes())
            foreach (var property in entity.GetProperties())
                property.SetColumnName(Regex.Replace(property.Name, "([a-z0-9])([A-Z])", "$1_$2").ToLowerInvariant());
    }
}

public sealed class GameTeam
{
    public ulong Id { get; set; }
    public string TeamName { get; set; }
    public string TeamCode { get; set; }
    public bool IsAdmin { get; set; }
    public uint HelpCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? FirstLoginAt { get; set; }
    public DateTime? DoorUnlockedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
}

public sealed class GameQuestion
{
    public uint Id { get; set; }
    public string QuestionKey { get; set; }
    public string QuestionText { get; set; }
    public string CorrectAnswer { get; set; }
    public byte SortOrder { get; set; }
}

public sealed class GameAnswer
{
    public ulong Id { get; set; }
    public ulong TeamId { get; set; }
    public uint QuestionId { get; set; }
    public string SubmittedAnswer { get; set; }
    public bool IsCorrect { get; set; }
    public DateTime SubmittedAt { get; set; }
    public Guid RequestId { get; set; }
}
