using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace GamMaSite.Features.GuessWho2026;

public sealed class GameError(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
}

public sealed class GuessWhoFilter(IConfiguration configuration, ILogger<GuessWhoFilter> logger) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        if (!configuration.GetValue("GuessWho2026:Enabled", true))
        {
            context.Result = new NotFoundObjectResult(new { error = "Efterforskningen er lukket." });
            return;
        }
        context.HttpContext.Response.Headers.CacheControl = "no-store";
        var executed = await next();
        if (executed.Exception == null || executed.ExceptionHandled) return;
        if (executed.Exception is GameError error)
            executed.Result = new ObjectResult(new { error = error.Message }) { StatusCode = error.Status };
        else
        {
            logger.LogError(executed.Exception, "Guess Who request failed");
            executed.Result = new ObjectResult(new { error = "Efterforskningsarkivet svarer ikke. Prøv igen om lidt." })
                { StatusCode = 503 };
        }
        executed.ExceptionHandled = true;
    }
}
