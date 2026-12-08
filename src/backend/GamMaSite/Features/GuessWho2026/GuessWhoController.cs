using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Globalization;
using System.Linq;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace GamMaSite.Features.GuessWho2026;

[ApiController]
[Route("api/guesswho2026")]
[Authorize(AuthenticationSchemes = GuessWhoRegistration.Scheme)]
[AutoValidateAntiforgeryToken]
[ServiceFilter(typeof(GuessWhoFilter))]
public sealed class GuessWhoController(GuessWhoDbContext db, IAntiforgery antiforgery) : ControllerBase
{
    private static DateTime? Utc(DateTime? date) => date.HasValue ? DateTime.SpecifyKind(date.Value, DateTimeKind.Utc) : null;
    private static string Normalise(string value) => Regex.Replace(value.Normalize(NormalizationForm.FormKC).Trim(), @"\s+", " ");
    private static bool SameAnswer(string a, string b) => string.Equals(Normalise(a), Normalise(b), StringComparison.OrdinalIgnoreCase);
    private ulong TeamId => ulong.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
        ? id : throw new GameError(401, "Log ind for at fortsætte.");

    [HttpGet("csrf")]
    [AllowAnonymous]
    public IActionResult Csrf() => Ok(new { token = antiforgery.GetAndStoreTokens(HttpContext).RequestToken });

    [HttpGet("session")]
    [AllowAnonymous]
    public async Task<IActionResult> Session(CancellationToken ct)
    {
        var authentication = await HttpContext.AuthenticateAsync(GuessWhoRegistration.Scheme);
        if (!authentication.Succeeded) return Ok(new { isAuthenticated = false });
        HttpContext.User = authentication.Principal;
        if (!ulong.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)) return Ok(new { isAuthenticated = false });
        var team = await db.Teams.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (team == null)
        {
            await HttpContext.SignOutAsync(GuessWhoRegistration.Scheme);
            return Ok(new { isAuthenticated = false });
        }
        return Ok(await State(team, ct));
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("guesswho-login")]
    public async Task<IActionResult> Login(LoginInput input, CancellationToken ct)
    {
        var name = input.TeamName.Trim();
        var team = await db.Teams.SingleOrDefaultAsync(x => x.TeamName == name, ct);
        if (team == null || !CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(team.TeamCode), Encoding.UTF8.GetBytes(input.Code.Trim())))
            throw new GameError(401, "Holdnavn eller kode er forkert.");
        if (team.FirstLoginAt == null)
        {
            team.FirstLoginAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
        }
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, team.Id.ToString(CultureInfo.InvariantCulture)),
            new Claim(ClaimTypes.Name, team.TeamName)
        };
        await HttpContext.SignInAsync(GuessWhoRegistration.Scheme,
            new ClaimsPrincipal(new ClaimsIdentity(claims, GuessWhoRegistration.Scheme)),
            new AuthenticationProperties { IsPersistent = true, AllowRefresh = true, ExpiresUtc = DateTimeOffset.UtcNow.AddDays(14) });
        return Ok(await State(team, ct));
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(GuessWhoRegistration.Scheme);
        return NoContent();
    }

    [HttpGet("tickets")]
    public async Task<IActionResult> Tickets(CancellationToken ct)
    {
        await RequireAccess(ct);
        return Ok(FlightArchive.Tickets);
    }

    [HttpPost("answer")]
    public async Task<IActionResult> Answer(AnswerInput input, CancellationToken ct)
    {
        if (!Guid.TryParse(input.RequestId, out var guid)) throw new GameError(400, "Ugyldigt indsendelsesnummer.");
        var value = input.Answer.Trim();
        if (value.Length == 0) throw new GameError(400, "Skriv et svar først.");
        var requestId = guid;
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        // Every submission for a team takes this row lock before inspecting answers.
        // This serialises different devices as well as duplicate HTTP requests.
        var locked = await db.Teams.FromSqlInterpolated($"SELECT * FROM gw2026_teams WHERE id = {TeamId} FOR UPDATE").ToListAsync(ct);
        var team = locked.SingleOrDefault() ?? throw new GameError(401, "Log ind igen.");
        var question = await db.Questions.AsNoTracking().SingleOrDefaultAsync(x => x.Id == input.QuestionId, ct)
            ?? throw new GameError(400, "Spørgsmålet findes ikke.");
        var previous = await db.Answers.AsNoTracking().SingleOrDefaultAsync(x => x.TeamId == team.Id && x.RequestId == requestId, ct);
        if (previous != null)
        {
            if (previous.QuestionId != input.QuestionId || previous.SubmittedAnswer != value)
                throw new GameError(409, "Denne indsendelse er allerede brugt til et andet svar.");
            await transaction.CommitAsync(ct);
            return Ok(new { correct = previous.IsCorrect, alreadySolved = false, state = await State(team, ct) });
        }
        if (question.QuestionKey != "door" && !await DoorIsOpen(team.Id, ct))
            throw new GameError(403, "Døren skal åbnes først.");
        if (await db.Answers.AnyAsync(x => x.TeamId == team.Id && x.QuestionId == question.Id && x.IsCorrect, ct))
        {
            await transaction.CommitAsync(ct);
            return Ok(new { correct = true, alreadySolved = true, state = await State(team, ct) });
        }
        var correct = SameAnswer(value, question.CorrectAnswer);
        var now = DateTime.UtcNow;
        db.Answers.Add(new GameAnswer
        {
            TeamId = team.Id, QuestionId = question.Id, SubmittedAnswer = value,
            IsCorrect = correct, SubmittedAt = now, RequestId = requestId
        });
        if (correct && question.QuestionKey == "door") team.DoorUnlockedAt ??= now;
        await db.SaveChangesAsync(ct);
        if (correct && question.QuestionKey != "door" && team.FinishedAt == null)
        {
            var finalIds = await db.Questions.Where(x => x.QuestionKey != "door").Select(x => x.Id).ToListAsync(ct);
            var solved = await db.Answers.Where(x => x.TeamId == team.Id && x.IsCorrect && finalIds.Contains(x.QuestionId))
                .Select(x => x.QuestionId).Distinct().CountAsync(ct);
            if (finalIds.Count > 0 && solved == finalIds.Count)
            {
                team.FinishedAt = now;
                await db.SaveChangesAsync(ct);
            }
        }
        await transaction.CommitAsync(ct);
        return Ok(new { correct, alreadySolved = false, state = await State(team, ct) });
    }

    [HttpGet("admin")]
    public async Task<IActionResult> Admin(CancellationToken ct)
    {
        await RequireAccess(ct, admin: true);
        var questions = await db.Questions.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
        var teams = await db.Teams.AsNoTracking().Where(x => !x.IsAdmin).OrderBy(x => x.TeamName).ToListAsync(ct);
        var history = await db.Answers.AsNoTracking().OrderByDescending(x => x.Id).ToListAsync(ct);
        return Ok(new
        {
            questions = questions.Select(q => new { q.Id, key = q.QuestionKey, text = q.QuestionText, q.CorrectAnswer }),
            teams = teams.Select(t => new
            {
                t.Id, name = t.TeamName, code = t.TeamCode, t.HelpCount,
                firstLoginAt = Utc(t.FirstLoginAt), doorUnlockedAt = Utc(t.DoorUnlockedAt), finishedAt = Utc(t.FinishedAt),
                questions = questions.Select(q => Progress(q, history.Where(a => a.TeamId == t.Id && a.QuestionId == q.Id).ToList())),
                answers = history.Where(a => a.TeamId == t.Id).Select(a => new
                {
                    a.Id, a.QuestionId, a.SubmittedAnswer, a.IsCorrect, submittedAt = Utc(a.SubmittedAt)
                })
            })
        });
    }

    [HttpPost("admin/teams/{id}/help")]
    public async Task<IActionResult> Help(ulong id, HelpInput input, CancellationToken ct)
    {
        await RequireAccess(ct, admin: true);
        if (input.Delta != 1 && input.Delta != -1) throw new GameError(400, "Hjælp ændres med én ad gangen.");
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        var locked = await db.Teams.FromSqlInterpolated($"SELECT * FROM gw2026_teams WHERE id = {id} FOR UPDATE").ToListAsync(ct);
        var team = locked.SingleOrDefault();
        if (team == null || team.IsAdmin) throw new GameError(404, "Holdet findes ikke.");
        if (input.Delta < 0 && team.HelpCount == 0) throw new GameError(400, "Hjælpetælleren er allerede nul.");
        team.HelpCount = checked((uint)((long)team.HelpCount + input.Delta));
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Ok(new { team.HelpCount });
    }

    private async Task<bool> DoorIsOpen(ulong teamId, CancellationToken ct) => await (
        from answer in db.Answers join question in db.Questions on answer.QuestionId equals question.Id
        where answer.TeamId == teamId && answer.IsCorrect && question.QuestionKey == "door"
        select answer.Id).AnyAsync(ct);

    private async Task<GameTeam> RequireAccess(CancellationToken ct, bool admin = false)
    {
        var id = TeamId;
        var team = await db.Teams.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new GameError(401, "Log ind igen.");
        if (admin && !team.IsAdmin) throw new GameError(403, "Denne side er kun for arrangører.");
        if (!await DoorIsOpen(id, ct)) throw new GameError(403, "Døren skal åbnes først.");
        return team;
    }

    private async Task<object> State(GameTeam team, CancellationToken ct)
    {
        var questions = await db.Questions.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
        var answers = await db.Answers.AsNoTracking().Where(x => x.TeamId == team.Id).ToListAsync(ct);
        var doorId = questions.SingleOrDefault(x => x.QuestionKey == "door")?.Id;
        var open = doorId.HasValue && answers.Any(x => x.QuestionId == doorId && x.IsCorrect);
        return new
        {
            isAuthenticated = true,
            team = new { team.Id, name = team.TeamName, team.IsAdmin, team.HelpCount, finishedAt = Utc(team.FinishedAt) },
            doorUnlocked = open,
            questions = questions.Where(q => open || q.QuestionKey == "door")
                .Select(q => Progress(q, answers.Where(a => a.QuestionId == q.Id).ToList()))
        };
    }

    private static object Progress(GameQuestion question, List<GameAnswer> answers)
    {
        var last = answers.OrderByDescending(x => x.Id).FirstOrDefault();
        var solved = answers.Where(x => x.IsCorrect).OrderBy(x => x.Id).FirstOrDefault();
        return new
        {
            question.Id, key = question.QuestionKey, text = question.QuestionText,
            attempts = answers.Count, solved = solved != null, solvedAt = Utc(solved?.SubmittedAt),
            lastCorrect = last == null ? (bool?)null : last.IsCorrect,
            lastAnswer = last?.SubmittedAnswer
        };
    }
}

public sealed record LoginInput(
    [Required, StringLength(120)] string TeamName,
    [Required, StringLength(128)] string Code);
public sealed record AnswerInput(
    uint QuestionId,
    [Required, StringLength(255)] string Answer,
    [Required, StringLength(36)] string RequestId);
public sealed record HelpInput(int Delta);
