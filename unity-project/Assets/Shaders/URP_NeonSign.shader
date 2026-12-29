Shader "Soulbreach/URP_NeonSign"
{
    Properties
    {
        [MainTexture] _BaseMap ("Billboard Atlas", 2D) = "white" {}
        [MainColor] _BaseColor ("Base Tint", Color) = (1, 1, 1, 1)
        [HDR] _EmissionColor ("Emission Color", Color) = (1, 1, 1, 1)
        _EmissionStrength ("Emission Strength", Range(0.0, 5.0)) = 1.8
        _PulseSpeed ("Pulse Speed", Range(0.0, 12.0)) = 2.4
        _PulseMin ("Pulse Minimum", Range(0.1, 1.0)) = 0.72
        _ScanlineDensity ("Scanline Density", Range(10.0, 400.0)) = 140.0
        _ScanlineSpeed ("Scanline Speed", Range(-10.0, 10.0)) = 2.5
        _ScanlineStrength ("Scanline Strength", Range(0.0, 1.0)) = 0.25
        _GlitchSpeed ("Glitch Speed", Range(0.0, 20.0)) = 4.0
        _GlitchStrength ("Glitch Strength", Range(0.0, 0.05)) = 0.008
        _ChromaticOffset ("Chromatic Offset", Range(0.0, 0.015)) = 0.003
    }

    SubShader
    {
        Tags
        {
            "RenderType" = "Opaque"
            "RenderPipeline" = "UniversalPipeline"
            "Queue" = "Geometry"
            "IgnoreProjector" = "True"
        }

        LOD 100

        Pass
        {
            Name "NeonSignUnlit"
            Tags { "LightMode" = "UniversalForward" }

            Cull Back
            ZWrite On

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv : TEXCOORD0;
                float2 rawUv : TEXCOORD1;
                float fogFactor : TEXCOORD2;
            };

            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);

            CBUFFER_START(UnityPerMaterial)
                float4 _BaseMap_ST;
                half4 _BaseColor;
                half4 _EmissionColor;
                half _EmissionStrength;
                half _PulseSpeed;
                half _PulseMin;
                half _ScanlineDensity;
                half _ScanlineSpeed;
                half _ScanlineStrength;
                half _GlitchSpeed;
                half _GlitchStrength;
                half _ChromaticOffset;
            CBUFFER_END

            float Hash11(float p)
            {
                p = frac(p * 0.1031);
                p *= p + 33.33;
                p *= p + p;
                return frac(p);
            }

            Varyings vert(Attributes input)
            {
                Varyings output;
                VertexPositionInputs posInputs = GetVertexPositionInputs(input.positionOS.xyz);
                output.positionCS = posInputs.positionCS;
                output.uv = TRANSFORM_TEX(input.uv, _BaseMap);
                output.rawUv = input.uv;
                output.fogFactor = ComputeFogFactor(posInputs.positionCS.z);
                return output;
            }

            half4 frag(Varyings input) : SV_Target
            {
                float timeVal = _Time.y;
                float glitchTick = floor(timeVal * _GlitchSpeed);
                float bandNoise = Hash11(floor(input.rawUv.y * 16.0) + glitchTick * 17.3);
                float glitchGate = step(0.92, Hash11(glitchTick * 3.17)) * step(0.65, bandNoise);
                float glitchShift = (bandNoise - 0.5) * 2.0 * _GlitchStrength * glitchGate;

                float2 uv = input.uv + float2(glitchShift, 0.0);
                float2 caOffset = float2(_ChromaticOffset * (0.35 + glitchGate * 1.65), 0.0);

                // Clamp within the active atlas quadrant to prevent cross-bleed on billboard_holo_pack.png.
                float2 uvMin = _BaseMap_ST.zw + 0.002;
                float2 uvMax = _BaseMap_ST.zw + _BaseMap_ST.xy - 0.002;

                half r = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, clamp(uv + caOffset, uvMin, uvMax)).r;
                half4 baseSample = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, clamp(uv, uvMin, uvMax));
                half b = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, clamp(uv - caOffset, uvMin, uvMax)).b;

                half3 col = half3(r, baseSample.g, b) * _BaseColor.rgb;

                // Scrolling CRT/holo scanlines
                float scanWave = sin((input.rawUv.y * _ScanlineDensity + timeVal * _ScanlineSpeed) * 6.2831853);
                half scanFactor = lerp(1.0h, 0.5h + 0.5h * (half)scanWave, _ScanlineStrength);

                // Gentle neon pulse
                half pulse = lerp(_PulseMin, 1.0h, 0.5h + 0.5h * (half)sin(timeVal * _PulseSpeed));
                half3 finalRgb = col * _EmissionColor.rgb * _EmissionStrength * scanFactor * pulse;
                finalRgb = MixFog(finalRgb, input.fogFactor);

                return half4(finalRgb, 1.0h);
            }
            ENDHLSL
        }
    }

    Fallback "Universal Render Pipeline/Unlit"
}
