using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Tempo.Api.Models.Responses;

/// <summary>
/// An all-time best effort the workout holds now (<c>personalBests</c> on <c>GET /workouts</c> items).
/// </summary>
public class PersonalBestDocument
{
    /// <summary>Distance name, e.g. "5K".</summary>
    [Required]
    [JsonPropertyName("distance")]
    public string Distance { get; set; } = string.Empty;

    [Required]
    [JsonPropertyName("distanceM")]
    public double DistanceM { get; set; }

    [Required]
    [JsonPropertyName("timeS")]
    public int TimeS { get; set; }
}

/// <summary>
/// An all-time best effort the workout holds now, with the best it beat
/// (<c>personalBests</c> on <c>GET /workouts/{id}</c>).
/// </summary>
public class PersonalBestDetailDocument
{
    /// <summary>Distance name, e.g. "5K".</summary>
    [Required]
    [JsonPropertyName("distance")]
    public string Distance { get; set; } = string.Empty;

    [Required]
    [JsonPropertyName("distanceM")]
    public double DistanceM { get; set; }

    [Required]
    [JsonPropertyName("timeS")]
    public int TimeS { get; set; }

    /// <summary>Best among workouts that started earlier; null for the first effort at the distance.</summary>
    [JsonPropertyName("previousTimeS")]
    public int? PreviousTimeS { get; set; }
}
