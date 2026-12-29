Shader "Soulbreach/URP_HologramScan"
{
    Properties
    {
        [MainColor] _BaseColor ("Hologram Color", Color) = (0.22, 0.74, 0.97, 0.65)
        [HDR] _RimColor ("Fresnel Rim Color", Color) = (0.65, 0.92, 1.0, 1.0)
        _RimPower ("Fresnel Power", Range(0.5, 8.0)) = 2.6
        _ScanlineDensity ("Scanline Density", Range(5.0, 200.0)) = 48.0
        _ScanlineSpeed ("Scanline Speed", Range(-10.0, 10.0)) = 2.0
        _FlickerSpeed ("Flicker Speed", Range(0.0, 30.0)) = 8.0
        _GlitchAmplitude ("Vertex Glitch Amplitude", Range(0.0, 0.25)) = 0.03
        _Alpha ("Master Alpha", Range(0.0, 1.0)) = 0.78
    }

    SubShader
    {
        Tags
        {
            "RenderType" = "Transparent"
            "RenderPipeline" = "UniversalPipeline"
            "Queue" = "Transparent"
            "IgnoreProjector" = "True"
        }

        LOD 100

        Pass
        {
            Name "HologramScanForward"
            Tags { "LightMode" = "UniversalForward" }

            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite Off
            Cull Off

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
                float2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float3 normalWS : TEXCOORD1;
                float2 uv : TEXCOORD2;
                float fogFactor : TEXCOORD3;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half4 _RimColor;
                half _RimPower;
                half _ScanlineDensity;
                half _ScanlineSpeed;
                half _FlickerSpeed;
                half _GlitchAmplitude;
                half _Alpha;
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
                float3 posOS = input.positionOS.xyz;

                float tick = floor(_Time.y * 12.0);
                float spike = step(0.93, Hash11(tick * 5.71));
                float band = sin(posOS.y * 14.0 + _Time.y * 22.0);
                posOS.x += band * _GlitchAmplitude * spike;

                VertexPositionInputs posInputs = GetVertexPositionInputs(posOS);
                VertexNormalInputs normInputs = GetVertexNormalInputs(input.normalOS);

                output.positionCS = posInputs.positionCS;
                output.positionWS = posInputs.positionWS;
                output.normalWS = normInputs.normalWS;
                output.uv = input.uv;
                output.fogFactor = ComputeFogFactor(posInputs.positionCS.z);
                return output;
            }

            half4 frag(Varyings input) : SV_Target
            {
                half3 viewDirWS = normalize((half3)GetWorldSpaceViewDir(input.positionWS));
                half3 normWS = normalize((half3)input.normalWS);

                // Double-sided Fresnel rim
                half ndv = abs(dot(normWS, viewDirWS));
                half fresnel = pow(saturate(1.0h - ndv), _RimPower);

                // Vertical scrolling scanlines anchored to world height
                float scanCoord = input.positionWS.y * _ScanlineDensity - _Time.y * _ScanlineSpeed;
                half scan = 0.55h + 0.45h * (half)sin(scanCoord * 6.2831853);
                half pulseBar = smoothstep(0.92, 1.0, frac(input.uv.y - _Time.y * 0.35));

                // Glitch flicker modulation
                half flicker = 0.85h + 0.15h * (half)sin(_Time.y * _FlickerSpeed + sin(_Time.y * 19.3));

                half3 col = lerp(_BaseColor.rgb, _RimColor.rgb, saturate(fresnel + pulseBar * 0.65h)) * (scan + pulseBar * 0.5h) * flicker;
                half alpha = saturate((_BaseColor.a * 0.35h + fresnel * 0.85h + pulseBar * 0.3h) * scan * flicker * _Alpha);

                col = MixFog(col, input.fogFactor);
                return half4(col, alpha);
            }
            ENDHLSL
        }
    }

    Fallback "Universal Render Pipeline/Unlit"
}
